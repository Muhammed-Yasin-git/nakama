import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../../core/interfaces/order.interface';
import type {
  DashboardCustomerSummary,
  DashboardDateRange,
  DashboardGrowth,
  DashboardOrderStatus,
  DashboardRangePreset,
  OrderStatusCount,
  RevenuePoint,
} from '../models/admin-dashboard.models';
import { classifyStock, LOW_STOCK_THRESHOLD } from '../../../../core/utils/stock-classification';

export { LOW_STOCK_THRESHOLD };
export const ORDER_STATUSES: readonly DashboardOrderStatus[] = [
  'placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled',
];

const unboundedGrowth: DashboardGrowth = { value: null, label: 'No prior comparison', direction: 'neutral' };

/** Resolves local calendar ranges and an equal-length preceding comparison period. */
export function resolveDashboardDateRange(
  preset: DashboardRangePreset,
  now = new Date(),
  customStart?: string,
  customEnd?: string,
): DashboardDateRange | null {
  const today = localDateKey(now);
  if (preset === 'allTime') return { preset, startDate: null, endDate: null, comparisonStartDate: null, comparisonEndDate: null };
  if (preset === 'custom') {
    if (!isValidLocalDateKey(customStart) || !isValidLocalDateKey(customEnd) || customStart! > customEnd!) return null;
    return withComparison(preset, customStart!, customEnd!);
  }

  const end = preset === 'yesterday' ? addLocalDays(today, -1) : today;
  let start: string;
  switch (preset) {
    case 'today': start = today; break;
    case 'yesterday': start = end; break;
    case 'last7Days': start = addLocalDays(today, -6); break;
    case 'last30Days': start = addLocalDays(today, -29); break;
    case 'thisMonth': start = `${today.slice(0, 7)}-01`; break;
    case 'thisYear': start = `${today.slice(0, 4)}-01-01`; break;
    default: return null;
  }
  return withComparison(preset, start, end);
}

export function isValidLocalDateKey(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00`);
  return !Number.isNaN(parsed.getTime()) && localDateKey(parsed) === value;
}

export function countOrdersInRange(orders: readonly Order[], range: DashboardDateRange): number {
  return orders.filter((order) => isTimestampInRange(order.createdAt, range.startDate, range.endDate)).length;
}

/** Only successful simulated UPI records establish collection; pending COD and cancelled orders do not. */
export function calculateCollectedRevenue(orders: readonly Order[], startDate: string | null, endDate: string | null): number {
  return orders.reduce((total, order) => {
    if (order.status === 'cancelled' || order.payment.method !== 'upi' || order.payment.status !== 'simulated_success') return total;
    // The prototype has no refund fields. Order total is therefore the recorded payable amount with no inferred refund.
    if (!isTimestampInRange(order.createdAt, startDate, endDate)) return total;
    return total + Math.max(0, order.total);
  }, 0);
}

export function countCustomersInRange(customers: readonly DashboardCustomerSummary[], startDate: string | null, endDate: string | null): number {
  return customers.filter((customer) => customer.role === 'customer' && isTimestampInRange(customer.createdAt, startDate, endDate)).length;
}

/** Missing and unknown roles are normalized to customer, matching AuthService.normalizeRole. */
export function mapDashboardCustomer(value: { id: string; username: string; createdAt: string; role?: unknown }): DashboardCustomerSummary {
  return { id: value.id, username: value.username, createdAt: value.createdAt, role: value.role === 'admin' ? 'admin' : 'customer' };
}

export function calculateGrowth(current: number, previous: number, comparisonAvailable: boolean): DashboardGrowth {
  // A zero baseline has no meaningful percentage denominator; label it without Infinity or fabricated growth.
  if (!comparisonAvailable) return unboundedGrowth;
  if (previous === 0) return current === 0
    ? { value: 0, label: '0% vs prior period', direction: 'neutral' }
    : { value: null, label: 'New in this period', direction: 'neutral' };
  const value = ((current - previous) / previous) * 100;
  return { value, label: `${value > 0 ? '+' : ''}${Math.round(value)}% vs prior period`, direction: value > 0 ? 'up' : value < 0 ? 'down' : 'neutral' };
}

export function statusDistribution(orders: readonly Order[], range: DashboardDateRange): OrderStatusCount[] {
  const inRange = orders.filter((order) => isTimestampInRange(order.createdAt, range.startDate, range.endDate));
  const total = inRange.length;
  return ORDER_STATUSES.map((status) => {
    const count = inRange.filter((order) => order.status === status).length;
    return { status, count, percentage: total === 0 ? 0 : (count / total) * 100 };
  }).filter((item) => item.count > 0);
}

export function recentOrders(orders: readonly Order[], range: DashboardDateRange): Order[] {
  return [...orders
    .filter((order) => isTimestampInRange(order.createdAt, range.startDate, range.endDate))]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .slice(0, 5);
}

export function inventoryAlerts(products: readonly MangaProduct[]): { items: MangaProduct[]; total: number } {
  const alerts = [...products.filter((product) => classifyStock(product.stock) !== 'in-stock')]
    .sort((left, right) => Number(left.stock > 0) - Number(right.stock > 0) || left.stock - right.stock || left.title.localeCompare(right.title));
  return { items: alerts.slice(0, 5), total: alerts.length };
}

/** Produces actual collected revenue by local calendar interval and fills missing intervals with zero. */
export function aggregateRevenue(orders: readonly Order[], range: DashboardDateRange): RevenuePoint[] {
  // These JSON Server records have createdAt but no payment timestamp, so qualifying payments use the order time.
  const revenueOrders = orders.filter((order) => order.status !== 'cancelled' && order.payment.method === 'upi' && order.payment.status === 'simulated_success');
  if (revenueOrders.length === 0) return [];

  const timestamps = revenueOrders.map((order) => new Date(order.createdAt)).filter((date) => !Number.isNaN(date.getTime()));
  if (timestamps.length === 0) return [];
  const minimum = range.startDate ? fromLocalDateKey(range.startDate) : new Date(Math.min(...timestamps.map((date) => date.getTime())));
  const maximum = range.endDate ? fromLocalDateKey(range.endDate) : new Date();
  const yearly = range.preset === 'thisYear' || range.preset === 'allTime';
  const bucket = new Map<string, number>();
  for (const order of revenueOrders) {
    if (!isTimestampInRange(order.createdAt, range.startDate, range.endDate)) continue;
    const key = yearly ? localDateKey(new Date(new Date(order.createdAt).getFullYear(), new Date(order.createdAt).getMonth(), 1)) : localDateKey(new Date(order.createdAt));
    bucket.set(key, (bucket.get(key) ?? 0) + Math.max(0, order.total));
  }

  const result: RevenuePoint[] = [];
  const cursor = new Date(minimum.getFullYear(), minimum.getMonth(), minimum.getDate());
  const end = new Date(maximum.getFullYear(), maximum.getMonth(), maximum.getDate());
  let guard = 0;
  while (cursor <= end && guard < 400) {
    const key = yearly ? localDateKey(new Date(cursor.getFullYear(), cursor.getMonth(), 1)) : localDateKey(cursor);
    if (!result.length || result[result.length - 1].key !== key) {
      result.push({ key, label: yearly ? cursor.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }) : cursor.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), amount: bucket.get(key) ?? 0 });
    }
    if (yearly) cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return result;
}

function withComparison(preset: DashboardRangePreset, start: string, end: string): DashboardDateRange {
  const duration = differenceInLocalDays(start, end) + 1;
  const comparisonEnd = addLocalDays(start, -1);
  const comparisonStart = addLocalDays(comparisonEnd, -(duration - 1));
  return { preset, startDate: start, endDate: end, comparisonStartDate: comparisonStart, comparisonEndDate: comparisonEnd };
}

function isTimestampInRange(timestamp: string, start: string | null, end: string | null): boolean {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return false;
  const day = localDateKey(date);
  return (!start || day >= start) && (!end || day <= end);
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function fromLocalDateKey(key: string): Date { return new Date(`${key}T12:00:00`); }
function addLocalDays(key: string, amount: number): string { const date = fromLocalDateKey(key); date.setDate(date.getDate() + amount); return localDateKey(date); }
function differenceInLocalDays(start: string, end: string): number { return Math.round((fromLocalDateKey(end).getTime() - fromLocalDateKey(start).getTime()) / 86_400_000); }

