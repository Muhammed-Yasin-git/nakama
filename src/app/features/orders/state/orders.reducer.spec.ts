import type { Order } from '../../../core/interfaces/order.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { OrdersActions } from './orders.actions';
import { initialOrdersState, ordersReducer } from './orders.reducer';
import { selectOrdersNewestFirst } from './orders.selectors';

describe('ordersReducer and selectors', () => {
  it('stores only the authenticated user orders and sorts them newest first', () => {
    const loading = ordersReducer(initialOrdersState, OrdersActions.loadStarted({ userId: 'reader-a' }));
    const loaded = ordersReducer(loading, OrdersActions.loadSucceeded({
      userId: 'reader-a',
      orders: [order('older', 'reader-a', '2026-01-01'), order('foreign', 'reader-b', '2026-12-01'), order('newer', 'reader-a', '2026-06-01')],
    }));
    const sorted = selectOrdersNewestFirst.projector(Object.values(loaded.entities).filter((item): item is Order => !!item));
    expect(sorted.map((item) => item.id)).toEqual(['newer', 'older']);
    expect(loaded.userId).toBe('reader-a');
  });

  it('does not expose a previous account when a new account starts loading', () => {
    const loading = ordersReducer(initialOrdersState, OrdersActions.loadStarted({ userId: 'reader-a' }));
    const loaded = ordersReducer(loading, OrdersActions.loadSucceeded({ userId: 'reader-a', orders: [order('a', 'reader-a')] }));
    const switched = ordersReducer(loaded, OrdersActions.loadStarted({ userId: 'reader-b' }));
    expect(switched.userId).toBe('reader-b');
    expect(switched.ids).toEqual([]);
    expect(switched.status).toBe('loading');
  });

  it('represents a successful empty order response as loaded with no records', () => {
    const loading = ordersReducer(initialOrdersState, OrdersActions.loadStarted({ userId: 'reader-a' }));
    const empty = ordersReducer(loading, OrdersActions.loadSucceeded({ userId: 'reader-a', orders: [] }));
    expect(empty.status).toBe('loaded');
    expect(empty.ids).toEqual([]);
  });

  it('does not store a detail response that fails the ownership check', () => {
    const started = ordersReducer(initialOrdersState, OrdersActions.detailStarted({ userId: 'reader-a', orderId: 'foreign' }));
    const result = ordersReducer(started, OrdersActions.detailSucceeded({ userId: 'reader-a', orderId: 'foreign', order: order('foreign', 'reader-b') }));
    expect(result.detailStatus).toBe('not-found');
    expect(result.entities['foreign']).toBeUndefined();
  });

  it('clears loaded order data when the auth session changes or logs out', () => {
    const loading = ordersReducer(initialOrdersState, OrdersActions.loadStarted({ userId: 'reader-a' }));
    const loaded = ordersReducer(loading, OrdersActions.loadSucceeded({ userId: 'reader-a', orders: [order('a', 'reader-a')] }));
    expect(ordersReducer(loaded, AuthActions.logoutRequested())).toEqual(initialOrdersState);
    expect(ordersReducer(loaded, AuthActions.loginSucceeded({ user: { id: 'reader-b', username: 'Reader B', email: 'b@example.com', role: 'customer' } }))).toEqual(initialOrdersState);
  });

  it('stores the server cancellation snapshot only for the current user', () => {
    const loading = ordersReducer(initialOrdersState, OrdersActions.loadStarted({ userId: 'reader-a' }));
    const loaded = ordersReducer(loading, OrdersActions.loadSucceeded({ userId: 'reader-a', orders: [order('a', 'reader-a')] }));
    const cancelled = { ...order('a', 'reader-a'), status: 'cancelled' as const, cancellation: { reason: 'Changed my mind', cancelledAt: '2026-12-17T10:00:00.000Z' } };
    const updated = ordersReducer(loaded, OrdersActions.cancellationSucceeded({ userId: 'reader-a', order: cancelled }));
    expect(updated.entities['a']?.cancellation?.reason).toBe('Changed my mind');
    expect(updated.entities['a']?.status).toBe('cancelled');
    expect(ordersReducer(loaded, OrdersActions.cancellationSucceeded({ userId: 'reader-b', order: { ...cancelled, userId: 'reader-b' } })).entities['a']?.status).toBe('placed');
  });
});

function order(id: string, userId: string, createdAt = '2026-12-17T00:00:00.000Z'): Order {
  return {
    id, userId, orderNumber: `NK-${id}`, items: [], subtotal: 0, discountTotal: 0, deliveryCharge: 0, total: 0,
    deliveryAddress: { recipientName: 'Reader', mobileNumber: '9000000000', addressLine1: '1 Story Road', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001' },
    status: 'placed', payment: { method: 'cod', status: 'pending' }, cancellation: null, createdAt, updatedAt: createdAt,
  };
}
