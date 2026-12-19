import { createEntityAdapter, EntityState } from '@ngrx/entity';
import { createFeature, createReducer, on } from '@ngrx/store';
import type { Order } from '../../../core/interfaces/order.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { OrdersActions } from './orders.actions';

export type OrdersStatus = 'idle' | 'loading' | 'loaded' | 'error';
export type OrderDetailStatus = 'idle' | 'loading' | 'loaded' | 'not-found' | 'error';

export interface OrdersState extends EntityState<Order> {
  userId: string | null;
  status: OrdersStatus;
  error: string | null;
  activeOrderId: string | null;
  detailStatus: OrderDetailStatus;
  detailError: string | null;
  cancellationBusy: boolean;
  cancellationError: string | null;
  cancellationSuccessId: string | null;
}

export const ordersAdapter = createEntityAdapter<Order>();
export const initialOrdersState: OrdersState = ordersAdapter.getInitialState({
  userId: null,
  status: 'idle',
  error: null,
  activeOrderId: null,
  detailStatus: 'idle',
  detailError: null,
  cancellationBusy: false,
  cancellationError: null,
  cancellationSuccessId: null,
});

export const ordersReducer = createReducer(
  initialOrdersState,
  on(OrdersActions.loadStarted, (state, { userId }) => ({
    ...(state.userId === userId ? state : ordersAdapter.removeAll(state)),
    userId,
    status: 'loading' as const,
    error: null,
  })),
  on(OrdersActions.loadSucceeded, (state, { userId, orders }) => state.userId !== userId
    ? state
    : ordersAdapter.setAll(orders.filter((order) => order.userId === userId), { ...state, status: 'loaded', error: null })),
  on(OrdersActions.loadFailed, (state, { userId, message }) => userId !== null && state.userId !== userId
    ? state
    : { ...state, status: 'error' as const, error: message }),
  on(OrdersActions.detailStarted, (state, { userId, orderId }) => ({
    ...(state.userId === userId ? state : ordersAdapter.removeAll(state)),
    userId,
    activeOrderId: orderId,
    detailStatus: 'loading' as const,
    detailError: null,
    cancellationError: null,
    cancellationSuccessId: null,
  })),
  on(OrdersActions.detailSucceeded, (state, { userId, orderId, order }) => {
    if (state.userId !== userId) return state;
    if (!order || order.id !== orderId || order.userId !== userId) {
      return { ...state, detailStatus: 'not-found' as const, detailError: null };
    }
    return ordersAdapter.upsertOne(order, { ...state, detailStatus: 'loaded', detailError: null });
  }),
  on(OrdersActions.detailFailed, (state, { userId, message }) => userId !== null && state.userId !== userId
    ? state
    : { ...state, detailStatus: 'error' as const, detailError: message }),
  on(OrdersActions.cancellationRequested, (state) => ({ ...state, cancellationBusy: true, cancellationError: null, cancellationSuccessId: null })),
  on(OrdersActions.cancellationSucceeded, (state, { userId, order }) => {
    if (state.userId !== userId || order.userId !== userId || !state.entities[order.id]) return { ...state, cancellationBusy: false };
    return ordersAdapter.upsertOne(order, { ...state, cancellationBusy: false, cancellationError: null, cancellationSuccessId: order.id });
  }),
  on(OrdersActions.cancellationFailed, (state, { message }) => ({ ...state, cancellationBusy: false, cancellationError: message })),
  on(OrdersActions.feedbackCleared, (state) => ({ ...state, cancellationError: null, cancellationSuccessId: null })),
  on(
    AuthActions.restoreSessionRequested,
    AuthActions.sessionRestored,
    AuthActions.loginRequested,
    AuthActions.loginSucceeded,
    AuthActions.registrationRequested,
    AuthActions.registrationSucceeded,
    AuthActions.logoutRequested,
    AuthActions.logoutSucceeded,
    OrdersActions.stateCleared,
    () => ({ ...initialOrdersState }),
  ),
);

export const ordersFeature = createFeature({ name: 'orders', reducer: ordersReducer });
