import type { Order } from '../../../core/interfaces/order.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { CheckoutActions } from './checkout.actions';
import { checkoutReducer, initialCheckoutState } from './checkout.reducer';

describe('checkoutReducer', () => {
  it('tracks payment and order submission states and stores a created order', () => {
    const simulating = checkoutReducer(initialCheckoutState, CheckoutActions.upiSimulationRequested({ addressId: 'a1', outcome: 'success' }));
    expect(simulating.status).toBe('simulating');
    const creating = checkoutReducer(simulating, CheckoutActions.orderCreationStarted());
    expect(creating.status).toBe('creating');
    const success = checkoutReducer(creating, CheckoutActions.orderCreated({ order }));
    expect(success.status).toBe('success');
    expect(success.order?.orderNumber).toBe(order.orderNumber);
  });

  it('clears transient checkout state on logout', () => {
    const pending = checkoutReducer(initialCheckoutState, CheckoutActions.codOrderRequested({ addressId: 'a1' }));
    expect(checkoutReducer(pending, AuthActions.logoutRequested())).toEqual(initialCheckoutState);
  });

  it('tracks checkout mode and clears direct intent after completion or leaving checkout', () => {
    const direct = checkoutReducer(initialCheckoutState, CheckoutActions.directPurchaseStarted({ productId: 'vol-8', quantity: 2 }));
    expect(direct.mode).toBe('direct');
    expect(direct.directPurchase).toEqual({ productId: 'vol-8', quantity: 2 });

    const completed = checkoutReducer(direct, CheckoutActions.orderCreated({ order }));
    expect(completed.mode).toBe('direct');
    expect(completed.directPurchase).toBeNull();

    expect(checkoutReducer(direct, CheckoutActions.checkoutLeft())).toEqual(initialCheckoutState);
  });

  it('starts cart checkout with no stale direct-purchase intent', () => {
    const direct = checkoutReducer(initialCheckoutState, CheckoutActions.directPurchaseStarted({ productId: 'vol-8', quantity: 2 }));
    const cart = checkoutReducer(direct, CheckoutActions.cartCheckoutStarted());
    expect(cart.mode).toBe('cart');
    expect(cart.directPurchase).toBeNull();
  });
});

const order: Order = {
  id: 'order-id', orderNumber: 'NK-20261217-001', userId: 'reader-a', items: [],
  subtotal: 0, discountTotal: 0, deliveryCharge: 0, total: 0,
  deliveryAddress: { recipientName: 'Reader', mobileNumber: '9000000000', addressLine1: '12 Manga House', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001' },
  status: 'placed', payment: { method: 'cod', status: 'pending' }, cancellation: null,
  createdAt: '2026-12-17T00:00:00Z', updatedAt: '2026-12-17T00:00:00Z',
};
