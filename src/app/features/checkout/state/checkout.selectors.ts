
import { createSelector } from '@ngrx/store';
import { checkoutFeature } from './checkout.reducer';

export const selectCheckoutState = checkoutFeature.selectCheckoutState;

export const selectCheckoutMode = checkoutFeature.selectMode;
export const selectDirectPurchase = checkoutFeature.selectDirectPurchase;
export const selectCheckoutStatus = checkoutFeature.selectStatus;
export const selectCheckoutMessage = checkoutFeature.selectMessage;
export const selectCreatedOrder = checkoutFeature.selectOrder;

// Checkout restoration
export const selectCheckoutRestored = createSelector(
  selectCheckoutState,
  (state) => state.restored,
);

export const selectCheckoutBusy = createSelector(
  selectCheckoutStatus,
  (status) => status === 'simulating' || status === 'creating',
);
