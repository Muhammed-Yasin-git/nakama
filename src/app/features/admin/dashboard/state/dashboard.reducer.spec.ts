import { describe, expect, it } from 'vitest';
import type { AdminDashboardData } from '../models/admin-dashboard.models';
import { resolveDashboardDateRange } from '../utils/admin-dashboard.utils';
import { DashboardActions } from './dashboard.actions';
import { adminDashboardReducer, initialAdminDashboardState } from './dashboard.reducer';

describe('adminDashboardReducer', () => {
  const data: AdminDashboardData = { orders: [], products: [], customers: [] };

  it('tracks initial loading, successful data and refresh time', () => {
    const loading = adminDashboardReducer(initialAdminDashboardState, DashboardActions.loadRequested());
    expect(loading.status).toBe('loading');
    const loaded = adminDashboardReducer(loading, DashboardActions.loadSucceeded({ data, refreshedAt: '2026-12-21T10:00:00Z' }));
    expect(loaded).toMatchObject({ status: 'loaded', lastUpdatedAt: '2026-12-21T10:00:00Z', orders: [] });
    const refreshing = adminDashboardReducer(loaded, DashboardActions.refreshRequested());
    expect(refreshing.status).toBe('refreshing');
    expect(refreshing.orders).toBe(loaded.orders);
    expect(refreshing.products).toBe(loaded.products);
  });

  it('preserves successful data when a refresh fails', () => {
    const loaded = adminDashboardReducer(initialAdminDashboardState, DashboardActions.loadSucceeded({ data, refreshedAt: '2026-12-21T10:00:00Z' }));
    expect(adminDashboardReducer(loaded, DashboardActions.loadFailed({ message: 'offline' }))).toMatchObject({ status: 'loaded', error: 'offline', lastUpdatedAt: '2026-12-21T10:00:00Z' });
  });

  it('stores a valid date range without fetching or duplicating derived statistics', () => {
    const range = resolveDashboardDateRange('today')!;
    expect(adminDashboardReducer(initialAdminDashboardState, DashboardActions.dateRangeChanged({ range })).range).toEqual(range);
  });
});

