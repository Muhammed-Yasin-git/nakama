import { createSelector } from '@ngrx/store';
import { CHECKOUT_CONFIG } from '../../../core/config/checkout.config';
import { cartAdapter, cartFeature, type CartState } from './cart.reducer';

export const selectCartState = (state: { cart: CartState }) => state.cart;
const entitySelectors = cartAdapter.getSelectors();
export const selectAllCartItems = createSelector(selectCartState, entitySelectors.selectAll);
export const selectCartItemEntities = createSelector(selectCartState, entitySelectors.selectEntities);
export const selectCartItemCount = createSelector(selectAllCartItems, (items) =>
  items.reduce((count, item) => count + item.quantity, 0),
);
export const selectCartSubtotal = createSelector(selectAllCartItems, (items) =>
  items.reduce((amount, item) => amount + (item.product.originalPrice ?? item.product.price) * item.quantity, 0),
);
export const selectCartDiscountTotal = createSelector(selectAllCartItems, (items) =>
  items.reduce((amount, item) => amount + Math.max(0, (item.product.originalPrice ?? item.product.price) - item.product.price) * item.quantity, 0),
);
export const CART_DELIVERY_CHARGE = CHECKOUT_CONFIG.deliveryChargeInr;
export const selectCartTotal = createSelector(
  selectCartSubtotal,
  selectCartDiscountTotal,
  (subtotal, discount) => subtotal - discount + CART_DELIVERY_CHARGE,
);
export const selectCartUserId = cartFeature.selectUserId;
export const selectCartHydrated = cartFeature.selectHydrated;
export const selectCartNotice = cartFeature.selectNotice;
export const selectCartPersistenceAvailable = cartFeature.selectPersistenceAvailable;
