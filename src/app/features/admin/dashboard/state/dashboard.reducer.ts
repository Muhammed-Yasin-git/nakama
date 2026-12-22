import { createFeature, createReducer, on } from '@ngrx/store';
import type { DashboardCustomerSummary, DashboardDateRange, DashboardLoadStatus } from '../models/admin-dashboard.models';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../../core/interfaces/order.interface';
import { resolveDashboardDateRange } from '../utils/admin-dashboard.utils';
import { DashboardActions } from './dashboard.actions';

export interface AdminDashboardState {
  orders: Order[];
  products: MangaProduct[];
  customers: DashboardCustomerSummary[];
  status: DashboardLoadStatus;
  error: string | null;
  range: DashboardDateRange;
  lastUpdatedAt: string | null;
}

const defaultRange = resolveDashboardDateRange('last7Days')!;
export const initialAdminDashboardState: AdminDashboardState = {
  orders: [], products: [], customers: [], status: 'idle', error: null, range: defaultRange, lastUpdatedAt: null,
};

export const adminDashboardReducer = createReducer(
  initialAdminDashboardState,
  on(DashboardActions.loadRequested, (state) => ({ ...state, status: state.lastUpdatedAt ? 'refreshing' as const : 'loading' as const, error: null })),
  on(DashboardActions.refreshRequested, (state) => ({ ...state, status: state.lastUpdatedAt ? 'refreshing' as const : 'loading' as const, error: null })),
  on(DashboardActions.loadSucceeded, (state, { data, refreshedAt }) => ({ ...state, ...data, status: 'loaded' as const, error: null, lastUpdatedAt: refreshedAt })),
  on(DashboardActions.loadFailed, (state, { message }) => ({ ...state, status: state.lastUpdatedAt ? 'loaded' as const : 'error' as const, error: message })),
  on(DashboardActions.dateRangeChanged, (state, { range }) => ({ ...state, range })),
);

export const adminDashboardFeature = createFeature({ name: 'adminDashboard', reducer: adminDashboardReducer });

