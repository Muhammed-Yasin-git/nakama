import { createEntityAdapter, EntityState } from '@ngrx/entity';
import { createFeature, createReducer, on } from '@ngrx/store';
import { AuthActions } from '../../auth/state/auth.actions';
import type { CartItem } from '../../../core/interfaces/cart-item.interface';
import { CartActions } from './cart.actions';

export const MAX_PRODUCT_QUANTITY = 5;
export type CartNotice = 'added' | 'quantity-limited' | 'out-of-stock' | 'requires-user' | 'persistence-failed' | null;

export interface CartState extends EntityState<CartItem> {
  userId: string | null;
  hydrated: boolean;
  notice: CartNotice;
  persistenceAvailable: boolean;
}

export const cartAdapter = createEntityAdapter<CartItem>({
  selectId: (item) => item.product.id,
});

export const initialCartState: CartState = cartAdapter.getInitialState({
  userId: null,
  hydrated: false,
  notice: null,
  persistenceAvailable: true,
});

export const cartReducer = createReducer(
  initialCartState,
  on(CartActions.userScopeLoaded, (_state, { userId, items }) => {
    const safeItems = userId ? items.map(normalizeCartItem).filter((item): item is CartItem => item !== null) : [];
    return cartAdapter.setAll(safeItems, {
      ...initialCartState,
      userId,
      hydrated: true,
    });
  }),
  on(
    AuthActions.restoreSessionRequested,
    AuthActions.loginRequested,
    AuthActions.registrationRequested,
    AuthActions.logoutRequested,
    AuthActions.logoutSucceeded,
    () => ({ ...initialCartState }),
  ),
  on(CartActions.addProductRequested, (state, { product, quantity = 1 }) => {
    if (!state.userId) return { ...state, notice: 'requires-user' as const };
    if (product.stock <= 0) return { ...state, notice: 'out-of-stock' as const };

    const existing = state.entities[product.id];
    const currentQuantity = existing?.quantity ?? 0;
    const maxQuantity = Math.min(MAX_PRODUCT_QUANTITY, product.stock);
    const requested = Number.isFinite(quantity) ? Math.max(1, Math.floor(quantity)) : 1;
    const nextQuantity = Math.min(maxQuantity, currentQuantity + requested);
    if (nextQuantity <= currentQuantity) {
      return { ...state, notice: 'quantity-limited' as const };
    }

    const nextItem: CartItem = { product, quantity: nextQuantity };
    return cartAdapter.upsertOne(nextItem, {
      ...state,
      notice: nextQuantity < currentQuantity + requested ? 'quantity-limited' as const : 'added' as const,
    });
  }),
  on(CartActions.quantityChanged, (state, { productId, quantity, currentStock }) => {
    const item = state.entities[productId];
    if (!state.userId || !item) return state;
    const stock = currentStock ?? item.product.stock;
    if (!Number.isFinite(stock) || stock <= 0) return { ...state, notice: 'out-of-stock' as const };
    const maxQuantity = Math.min(MAX_PRODUCT_QUANTITY, stock);
    const requestedQuantity = Number.isFinite(quantity) ? Math.floor(quantity) : item.quantity;
    const normalized = Math.max(1, Math.min(maxQuantity, requestedQuantity));
    return cartAdapter.updateOne(
      { id: productId, changes: { quantity: normalized, product: { ...item.product, stock } } },
      { ...state, notice: normalized !== quantity ? 'quantity-limited' as const : null },
    );
  }),
  on(CartActions.itemRemoved, (state, { productId }) =>
    state.userId ? cartAdapter.removeOne(productId, { ...state, notice: null }) : state,
  ),
  on(CartActions.cartCleared, (state) =>
    state.userId ? cartAdapter.removeAll({ ...state, notice: null }) : state,
  ),
  on(CartActions.noticeCleared, (state) => ({ ...state, notice: null })),
  on(CartActions.persistenceSucceeded, (state) => ({ ...state, persistenceAvailable: true })),
  on(CartActions.persistenceFailed, (state) => ({ ...state, persistenceAvailable: false, notice: 'persistence-failed' })),
);

function normalizeCartItem(item: CartItem): CartItem | null {
  if (
    !item?.product ||
    typeof item.product.id !== 'string' ||
    typeof item.product.title !== 'string' ||
    !Number.isFinite(item.product.stock) ||
    !Number.isFinite(item.product.price) ||
    !Number.isInteger(item.quantity) ||
    item.product.stock <= 0 ||
    item.quantity <= 0
  ) return null;
  return {
    product: item.product,
    quantity: Math.min(MAX_PRODUCT_QUANTITY, item.product.stock, Math.floor(item.quantity)),
  };
}

export const cartFeature = createFeature({ name: 'cart', reducer: cartReducer });
