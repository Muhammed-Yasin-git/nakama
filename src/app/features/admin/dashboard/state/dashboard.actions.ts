import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { AdminDashboardData, DashboardDateRange } from '../models/admin-dashboard.models';

export const DashboardActions = createActionGroup({
  source: 'Admin Dashboard',
  events: {
    'Load Requested': emptyProps(),
    'Refresh Requested': emptyProps(),
    'Load Succeeded': props<{ data: AdminDashboardData; refreshedAt: string }>(),
    'Load Failed': props<{ message: string }>(),
    'Date Range Changed': props<{ range: DashboardDateRange }>(),
  },
});

