import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../../core/interfaces/order.interface';

export type DashboardRangePreset = 'today' | 'yesterday' | 'last7Days' | 'last30Days' | 'thisMonth' | 'thisYear' | 'allTime' | 'custom';
export type DashboardLoadStatus = 'idle' | 'loading' | 'loaded' | 'refreshing' | 'error';

export interface DashboardDateRange {
  preset: DashboardRangePreset;
  startDate: string | null;
  endDate: string | null;
  comparisonStartDate: string | null;
  comparisonEndDate: string | null;
}

/** Minimal customer data only; credential fields never enter dashboard state. */
export interface DashboardCustomerSummary {
  id: string;
  username: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

export interface AdminDashboardData {
  orders: Order[];
  products: MangaProduct[];
  customers: DashboardCustomerSummary[];
}

export type DashboardOrderStatus = Order['status'];

export interface RevenuePoint {
  key: string;
  label: string;
  amount: number;
}

export interface OrderStatusCount {
  status: DashboardOrderStatus;
  count: number;
  percentage: number;
}

export interface DashboardGrowth {
  value: number | null;
  label: string;
  direction: 'up' | 'down' | 'neutral';
}

export interface DashboardViewModel {
  collectedRevenue: number;
  ordersInRange: number;
  customersInRange: number;
  totalProducts: number;
  revenueGrowth: DashboardGrowth;
  orderGrowth: DashboardGrowth;
  customerGrowth: DashboardGrowth;
  revenuePoints: RevenuePoint[];
  revenueTimelineStart: string | null;
  revenueTimelineEnd: string | null;
  statusCounts: OrderStatusCount[];
  recentOrders: Order[];
  inventoryAlerts: MangaProduct[];
  inventoryAlertTotal: number;
}

