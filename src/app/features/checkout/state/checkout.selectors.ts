
import { createSelector } from '@ngrx/store';
import { type CheckoutState } from './checkout.reducer';

export const selectCheckoutState = (state: { checkout: CheckoutState }) => state.checkout;

export const selectCheckoutMode = createSelector(selectCheckoutState, (state) => state.mode);
export const selectDirectPurchase = createSelector(selectCheckoutState, (state) => state.directPurchase);
export const selectCheckoutStatus = createSelector(selectCheckoutState, (state) => state.status);
export const selectCheckoutMessage = createSelector(selectCheckoutState, (state) => state.message);
export const selectCreatedOrder = createSelector(selectCheckoutState, (state) => state.order);
export const selectPriceReviewRequired = createSelector(selectCheckoutState, (state) => state.priceReviewRequired);

// Checkout restoration
export const selectCheckoutRestored = createSelector(
  selectCheckoutState,
  (state) => state.restored,
);

export const selectCheckoutBusy = createSelector(
  selectCheckoutStatus,
  (status) => status === 'simulating' || status === 'creating',
);
