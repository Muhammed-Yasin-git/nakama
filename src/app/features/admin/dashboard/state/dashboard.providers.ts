import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { adminDashboardFeature } from './dashboard.reducer';
import { AdminDashboardEffects } from './dashboard.effects';

/** Registered once on the lazy dashboard route, not on the persistent admin shell. */
export const adminDashboardStateProviders = [provideState(adminDashboardFeature), provideEffects(AdminDashboardEffects)];

