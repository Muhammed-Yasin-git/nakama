import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { OrdersEffects } from './orders.effects';
import { ordersFeature } from './orders.reducer';

export const ordersStateProviders = [provideState(ordersFeature), provideEffects(OrdersEffects)];
