
import { createFeature, createReducer, on } from '@ngrx/store';

import type { Order } from '../../../core/interfaces/order.interface';
import type {
  CheckoutMode,
  DirectPurchaseIntent,
} from '../../../core/interfaces/checkout.interface';

import { AuthActions } from '../../auth/state/auth.actions';
import { CheckoutActions } from './checkout.actions';

export type CheckoutStatus =
  | 'idle'
  | 'simulating'
  | 'creating'
  | 'success'
  | 'error';

export interface CheckoutState {
  mode: CheckoutMode;
  directPurchase: DirectPurchaseIntent | null;
  status: CheckoutStatus;
  message: string | null;
  order: Order | null;
  restored: boolean;
  priceReviewRequired: boolean;
}

export const initialCheckoutState: CheckoutState = {
  mode: 'cart',
  directPurchase: null,
  status: 'idle',
  message: null,
  order: null,
  restored: false,
  priceReviewRequired: false,
};

export const checkoutReducer = createReducer(
  initialCheckoutState,

  // Cart checkout
  on(CheckoutActions.cartCheckoutStarted, () => ({
    ...initialCheckoutState,
    mode: 'cart' as const,
    restored: true,
  })),

  // Direct purchase checkout
  on(
    CheckoutActions.directPurchaseStarted,
    (_state, { productId, quantity }) => ({
      ...initialCheckoutState,
      mode: 'direct' as const,
      directPurchase: { productId, quantity },
      restored: true,
    }),
  ),

  // Restore checkout after browser refresh
  on(
    CheckoutActions.directPurchaseRestored,
    (state, { intent }) => ({
      ...state,
      mode: intent ? ('direct' as const) : state.mode,
      directPurchase: intent,
      restored: true,
    }),
  ),

  // Restoration completed without a saved direct purchase
  on(
    CheckoutActions.checkoutRestorationRequested,
    (state) => ({
      ...state,
      restored: false,
    }),
  ),

  // Order creation
  on(
    CheckoutActions.codOrderRequested,
    CheckoutActions.orderCreationStarted,
    (state) => ({
      ...state,
      status: 'creating' as const,
      message: null,
      priceReviewRequired: false,
    }),
  ),

  // Payment simulation
  on(
    CheckoutActions.upiSimulationRequested,
    CheckoutActions.paymentSimulationStarted,
    (state) => ({
      ...state,
      status: 'simulating' as const,
      message: null,
      order: null,
      priceReviewRequired: false,
    }),
  ),

  // Successful order
  on(CheckoutActions.orderCreated, (state, { order }) => ({
    ...state,
    status: 'success' as const,
    message: null,
    directPurchase: null,
    priceReviewRequired: false,
    order,
  })),

  // Failed order/payment
  on(
    CheckoutActions.paymentSimulationFailed,
    CheckoutActions.orderCreationFailed,
    (state, { message }) => ({
      ...state,
      status: 'error' as const,
      message,
      priceReviewRequired: false,
    }),
  ),

  on(CheckoutActions.priceReviewRequired, (state, { message }) => ({
    ...state,
    status: 'idle' as const,
    message,
    priceReviewRequired: true,
  })),

  // Reset checkout state
  on(
    AuthActions.loginRequested,
    AuthActions.registrationRequested,
    AuthActions.logoutRequested,
    AuthActions.logoutSucceeded,
    CheckoutActions.stateCleared,
    CheckoutActions.checkoutLeft,
    () => initialCheckoutState,
  ),
);

export const checkoutFeature = createFeature({
  name: 'checkout',
  reducer: checkoutReducer,
});
