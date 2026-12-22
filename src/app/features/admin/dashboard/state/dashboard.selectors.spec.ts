import { describe, expect, it } from 'vitest';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../../core/interfaces/order.interface';
import { DashboardActions } from './dashboard.actions';
import { adminDashboardFeature, adminDashboardReducer, initialAdminDashboardState } from './dashboard.reducer';
import { selectDashboardViewModel } from './dashboard.selectors';

describe('admin dashboard selectors', () => {
  it('derives the current catalogue snapshot and filtered order, revenue and status data', () => {
    const range = { preset: 'custom' as const, startDate: '2026-12-20', endDate: '2026-12-21', comparisonStartDate: '2026-12-18', comparisonEndDate: '2026-12-19' };
    const orders = [order('ok', 'upi', 'simulated_success', '2026-12-20T12:00:00Z'), order('pending', 'cod', 'pending', '2026-12-21T12:00:00Z')];
    const dashboard = adminDashboardReducer(initialAdminDashboardState, DashboardActions.loadSucceeded({ data: { orders, products: [product()], customers: [{ id: 'c', username: 'Reader', role: 'customer', createdAt: '2026-12-20T00:00:00Z' }] }, refreshedAt: '2026-12-21T12:00:00Z' }));
    const state = { [adminDashboardFeature.name]: { ...dashboard, range } };
    expect(selectDashboardViewModel(state)).toMatchObject({ collectedRevenue: 700, ordersInRange: 2, customersInRange: 1, totalProducts: 1, inventoryAlertTotal: 1 });
  });

  it('returns stable empty arrays and zero counts for an empty catalogue', () => {
    const state = { [adminDashboardFeature.name]: initialAdminDashboardState };
    expect(selectDashboardViewModel(state)).toMatchObject({ collectedRevenue: 0, ordersInRange: 0, customersInRange: 0, totalProducts: 0, statusCounts: [], recentOrders: [], inventoryAlerts: [] });
  });
});

function order(id: string, method: 'cod' | 'upi', payment: 'pending' | 'simulated_success' | 'simulated_failure', createdAt: string): Order {
  return { id, orderNumber: id, userId: 'u', items: [], subtotal: 700, discountTotal: 0, deliveryCharge: 0, total: 700, deliveryAddress: { recipientName: 'Reader', mobileNumber: '', addressLine1: '', addressLine2: '', city: '', state: '', postalCode: '' }, status: 'placed', payment: method === 'cod' ? { method: 'cod', status: 'pending' } : { method: 'upi', status: payment === 'pending' ? 'simulated_failure' : payment }, cancellation: null, createdAt, updatedAt: createdAt };
}
function product(): MangaProduct { return { id: 'p', title: 'Volume', series: 'Series', volume: 1, edition: 'English', price: 499, originalPrice: 599, discountPercent: 17, coverImage: null, description: '', stock: 0, rating: 4, addedAt: '2026-12-01', sagaId: 's', sagaSlug: 's' }; }

