import { TestBed } from '@angular/core/testing';
import type { Action } from '@ngrx/store';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { firstValueFrom, of, Subject, take, toArray, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order } from '../../../core/interfaces/order.interface';
import { OrderService } from '../../../core/services/order.service';
import { AuthActions } from '../../auth/state/auth.actions';
import { initialAuthState } from '../../auth/state/auth.reducer';
import { OrdersActions } from './orders.actions';
import { OrdersEffects } from './orders.effects';

describe('OrdersEffects', () => {
  let actions$: Subject<Action>;
  let effects: OrdersEffects;
  let orderService: {
    getOrdersForUser: ReturnType<typeof vi.fn>;
    getOrderForUser: ReturnType<typeof vi.fn>;
    cancelOrder: ReturnType<typeof vi.fn>;
  };
  let store: MockStore;

  beforeEach(() => {
    actions$ = new Subject<Action>();
    orderService = {
      getOrdersForUser: vi.fn(() => of([order('o1', 'reader-a')])),
      getOrderForUser: vi.fn(() => of(order('o1', 'reader-a'))),
      cancelOrder: vi.fn(() => of({ order: { ...order('o1', 'reader-a'), status: 'cancelled', cancellation: { reason: 'Changed mind', cancelledAt: '2026-12-17T10:00:00Z' } }, updatedProducts: [] })),
    };
    TestBed.configureTestingModule({ providers: [
      OrdersEffects,
      provideMockActions(() => actions$),
      provideMockStore({ initialState: { auth: { ...initialAuthState, currentUser: { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' }, status: 'authenticated', sessionRestored: true } } }),
      { provide: OrderService, useValue: orderService },
    ] });
    effects = TestBed.inject(OrdersEffects);
    store = TestBed.inject(MockStore);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('loads the current user orders without accepting a user ID from the page', async () => {
    const emitted = firstValueFrom(effects.loadOrders$.pipe(take(2), toArray()));
    actions$.next(OrdersActions.loadRequested());
    await expect(emitted).resolves.toEqual([
      OrdersActions.loadStarted({ userId: 'reader-a' }),
      OrdersActions.loadSucceeded({ userId: 'reader-a', orders: [order('o1', 'reader-a')] }),
    ]);
    expect(orderService.getOrdersForUser).toHaveBeenCalledWith('reader-a');
  });

  it('loads details using the authenticated user and returns null for an order not owned by them', async () => {
    orderService.getOrderForUser.mockReturnValueOnce(of(null));
    const emitted = firstValueFrom(effects.loadOrderDetail$.pipe(take(2), toArray()));
    actions$.next(OrdersActions.detailRequested({ orderId: 'foreign-order' }));
    await expect(emitted).resolves.toEqual([
      OrdersActions.detailStarted({ userId: 'reader-a', orderId: 'foreign-order' }),
      OrdersActions.detailSucceeded({ userId: 'reader-a', orderId: 'foreign-order', order: null }),
    ]);
    expect(orderService.getOrderForUser).toHaveBeenCalledWith('foreign-order', 'reader-a');
  });

  it('exposes an API failure without presenting orders as loaded', async () => {
    orderService.getOrdersForUser.mockReturnValueOnce(throwError(() => new Error('offline')));
    const emitted = firstValueFrom(effects.loadOrders$.pipe(take(2), toArray()));
    actions$.next(OrdersActions.loadRequested());
    await expect(emitted).resolves.toEqual([
      OrdersActions.loadStarted({ userId: 'reader-a' }),
      OrdersActions.loadFailed({ userId: 'reader-a', message: 'We could not load this order information. Please try again.' }),
    ]);
  });

  it('cancels with the authenticated user and requires a confirmed non-empty reason', async () => {
    const emitted = firstValueFrom(effects.cancelOrder$.pipe(take(1)));
    actions$.next(OrdersActions.cancellationRequested({ orderId: 'o1', request: { reason: ' Changed mind ', confirmed: true } }));
    await expect(emitted).resolves.toEqual(OrdersActions.cancellationSucceeded({
      userId: 'reader-a',
      order: { ...order('o1', 'reader-a'), status: 'cancelled', cancellation: { reason: 'Changed mind', cancelledAt: '2026-12-17T10:00:00Z' } },
    }));
    expect(orderService.cancelOrder).toHaveBeenCalledWith('o1', 'reader-a', 'Changed mind');
  });

  it('rejects a whitespace-only reason without calling the API', async () => {
    const emitted = firstValueFrom(effects.cancelOrder$.pipe(take(1)));
    actions$.next(OrdersActions.cancellationRequested({ orderId: 'o1', request: { reason: '   ', confirmed: true } }));
    await expect(emitted).resolves.toEqual(OrdersActions.cancellationFailed({ orderId: 'o1', message: 'Enter a reason and confirm cancellation to continue.' }));
    expect(orderService.cancelOrder).not.toHaveBeenCalled();
  });

  it('does not keep a stale user response after a session change', async () => {
    const pending = new Subject<Order[]>();
    orderService.getOrdersForUser.mockReturnValueOnce(pending);
    const received: Action[] = [];
    const subscription = effects.loadOrders$.subscribe((action) => received.push(action));
    actions$.next(OrdersActions.loadRequested());
    actions$.next(AuthActions.loginRequested({ email: 'b@example.com', password: 'secret' }));
    pending.next([order('stale', 'reader-a')]);
    expect(received).toEqual([OrdersActions.loadStarted({ userId: 'reader-a' })]);
    subscription.unsubscribe();
  });
});

function order(id: string, userId: string): Order {
  return {
    id, userId, orderNumber: `NK-${id}`, items: [], subtotal: 0, discountTotal: 0, deliveryCharge: 0, total: 0,
    deliveryAddress: { recipientName: 'Reader', mobileNumber: '9000000000', addressLine1: '1 Story Road', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001' },
    status: 'placed', payment: { method: 'cod', status: 'pending' }, cancellation: null,
    createdAt: '2026-12-17T00:00:00.000Z', updatedAt: '2026-12-17T00:00:00.000Z',
  };
}
