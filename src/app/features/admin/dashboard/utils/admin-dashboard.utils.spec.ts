import { describe, expect, it } from 'vitest';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../../core/interfaces/order.interface';
import { aggregateRevenue, calculateCollectedRevenue, calculateGrowth, countCustomersInRange, countOrdersInRange, inventoryAlerts, mapDashboardCustomer, recentOrders, resolveDashboardDateRange, statusDistribution } from './admin-dashboard.utils';

describe('admin dashboard aggregation rules', () => {
  const now = new Date(2026, 11, 21, 12);
  const last7 = resolveDashboardDateRange('last7Days', now)!;

  it('counts only successful simulated UPI amounts and excludes pending COD and cancelled orders', () => {
    expect(calculateCollectedRevenue([
      order('cod', 'cod', 'pending', 500),
      order('upi-pending', 'upi', 'simulated_failure', 200),
      order('upi-collected', 'upi', 'simulated_success', 700),
      order('upi-cancelled', 'upi', 'simulated_success', 900, 'cancelled'),
    ], last7.startDate, last7.endDate)).toBe(700);
  });

  it('counts every valid order status within the selected local-calendar range', () => {
    const orders = [order('inside', 'cod', 'pending', 1, 'placed', '2026-12-15T18:31:00Z'), order('older', 'cod', 'pending', 1, 'cancelled', '2026-12-14T18:29:00Z')];
    expect(countOrdersInRange(orders, last7)).toBe(1);
  });

  it('counts period registrations after excluding admins and retaining normalized legacy customers', () => {
    const customers = [
      { id: 'a', username: 'A', role: 'customer' as const, createdAt: '2026-12-20T10:00:00Z' },
      { id: 'b', username: 'B', role: 'admin' as const, createdAt: '2026-12-20T10:00:00Z' },
      { id: 'c', username: 'C', role: 'customer' as const, createdAt: '2026-12-01T10:00:00Z' },
    ];
    expect(countCustomersInRange(customers, last7.startDate, last7.endDate)).toBe(1);
    expect(mapDashboardCustomer({ id: 'legacy', username: 'Legacy', createdAt: '2026-12-20T00:00:00Z' })).toEqual({ id: 'legacy', username: 'Legacy', createdAt: '2026-12-20T00:00:00Z', role: 'customer' });
    const rawUser = { id: 'legacy', username: 'Legacy', createdAt: '2026-12-20T00:00:00Z', role: 'admin', passwordHash: 'secret' } as Parameters<typeof mapDashboardCustomer>[0];
    expect(Object.keys(mapDashboardCustomer(rawUser)).sort()).toEqual(['createdAt', 'id', 'role', 'username']);
  });

  it('validates custom local dates and preserves inclusive calendar-day boundaries', () => {
    expect(resolveDashboardDateRange('custom', now, '2026-02-29', '2026-03-01')).toBeNull();
    expect(resolveDashboardDateRange('custom', now, '2026-12-22', '2026-12-21')).toBeNull();
    expect(resolveDashboardDateRange('custom', now, '2026-12-20', '2026-12-21')).toMatchObject({ startDate: '2026-12-20', endDate: '2026-12-21', comparisonStartDate: '2026-12-18', comparisonEndDate: '2026-12-19' });
    expect(resolveDashboardDateRange('yesterday', now)).toMatchObject({ startDate: '2026-12-20', endDate: '2026-12-20' });
  });

  it('does not produce invalid growth when the previous period is zero or unavailable', () => {
    expect(calculateGrowth(2, 0, true)).toEqual({ value: null, label: 'New in this period', direction: 'neutral' });
    expect(calculateGrowth(0, 0, true).label).toBe('0% vs prior period');
    expect(calculateGrowth(3, 0, false)).toEqual({ value: null, label: 'No prior comparison', direction: 'neutral' });
    expect(calculateGrowth(15, 10, true).value).toBe(50);
  });

  it('aggregates only qualifying revenue and fills missing daily intervals with zero', () => {
    const range = resolveDashboardDateRange('custom', now, '2026-12-19', '2026-12-21')!;
    const points = aggregateRevenue([order('first', 'upi', 'simulated_success', 800, 'placed', '2026-12-19T10:00:00Z'), order('ignored', 'cod', 'pending', 900, 'placed', '2026-12-20T10:00:00Z')], range);
    expect(points.map(({ amount }) => amount)).toEqual([800, 0, 0]);
    expect(aggregateRevenue([order('pending', 'cod', 'pending', 300)], range)).toEqual([]);
  });

  it('distributes the actual supported statuses with counts and percentages', () => {
    const orders = [order('a', 'cod', 'pending', 1, 'placed'), order('b', 'cod', 'pending', 1, 'cancelled')];
    expect(statusDistribution(orders, last7)).toEqual([
      { status: 'placed', count: 1, percentage: 50 }, { status: 'cancelled', count: 1, percentage: 50 },
    ]);
  });

  it('sorts a copied recent-order list newest-first without mutating source data', () => {
    const source = [order('older', 'cod', 'pending', 1, 'placed', '2026-12-16T10:00:00Z'), order('newer', 'cod', 'pending', 1, 'placed', '2026-12-21T10:00:00Z')];
    expect(recentOrders(source, last7).map((item) => item.id)).toEqual(['newer', 'older']);
    expect(source.map((item) => item.id)).toEqual(['older', 'newer']);
  });

  it('prioritizes out-of-stock then lowest positive stock and returns only five alerts', () => {
    const products = [product('five', 5), product('one', 1), product('zero', 0), product('four', 4), product('three', 3), product('two', 2), product('healthy', 6)];
    const result = inventoryAlerts(products);
    expect(result.total).toBe(6);
    expect(result.items.map((item) => item.stock)).toEqual([0, 1, 2, 3, 4]);
  });

  it('returns no inventory alerts when the collection has no low-stock records', () => {
    expect(inventoryAlerts([product('healthy', 6)])).toEqual({ items: [], total: 0 });
  });
});

function order(id: string, method: 'cod' | 'upi', paymentStatus: 'pending' | 'simulated_success' | 'simulated_failure', total: number, status: Order['status'] = 'placed', createdAt = '2026-12-20T10:00:00Z'): Order {
  return { id, orderNumber: `NK-${id}`, userId: 'demo', items: [], subtotal: total, discountTotal: 0, deliveryCharge: 0, total, deliveryAddress: { recipientName: 'Reader', mobileNumber: '9000000000', addressLine1: 'Street', addressLine2: '', city: 'City', state: 'State', postalCode: '123456' }, status, payment: method === 'cod' ? { method: 'cod', status: 'pending' } : { method: 'upi', status: paymentStatus === 'pending' ? 'simulated_failure' : paymentStatus }, cancellation: null, createdAt, updatedAt: createdAt };
}

function product(id: string, stock: number): MangaProduct {
  return { id, title: id, series: id, volume: 1, edition: 'English', price: 499, originalPrice: 599, discountPercent: 17, coverImage: null, description: '', stock, rating: 4, addedAt: '2026-12-01', sagaId: 'saga', sagaSlug: 'saga' };
}

