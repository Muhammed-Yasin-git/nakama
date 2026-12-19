
import { createEntityAdapter, EntityState } from '@ngrx/entity';
import { createFeature, createReducer, on } from '@ngrx/store';
import { AuthActions } from '../../auth/state/auth.actions';
import { WishlistActions } from './wishlist.actions';

export interface WishlistState extends EntityState<string> {
  userId: string | null;
  hydrated: boolean;
  persistenceAvailable: boolean;
}

export const wishlistAdapter = createEntityAdapter<string>({
  selectId: (productId) => productId,
});

export const initialWishlistState: WishlistState =
  wishlistAdapter.getInitialState({
    userId: null,
    hydrated: false,
    persistenceAvailable: true,
  });

export const wishlistReducer = createReducer(
  initialWishlistState,

  on(WishlistActions.userScopeLoaded, (_state, { userId, productIds }) =>
    wishlistAdapter.setAll(userId ? [...new Set(productIds)] : [], {
      ...initialWishlistState,
      userId,
      hydrated: true,
    }),
  ),

  on(
    AuthActions.restoreSessionRequested,
    AuthActions.loginRequested,
    AuthActions.registrationRequested,
    AuthActions.logoutRequested,
    AuthActions.logoutSucceeded,
    () => ({ ...initialWishlistState }),
  ),

  on(WishlistActions.productToggled, (state, { productId }) => {
    if (!state.userId) return state;

    const exists = state.entities[productId] !== undefined;

    return exists
      ? wishlistAdapter.removeOne(productId, state)
      : wishlistAdapter.addOne(productId, state);
  }),

  on(WishlistActions.productRemoved, (state, { productId }) =>
    state.userId
      ? wishlistAdapter.removeOne(productId, state)
      : state,
  ),

  on(WishlistActions.allProductsCleared, (state) =>
    state.userId
      ? wishlistAdapter.removeAll(state)
      : state,
  ),

  on(WishlistActions.persistenceSucceeded, (state) => ({
    ...state,
    persistenceAvailable: true,
  })),

  on(WishlistActions.persistenceFailed, (state) => ({
    ...state,
    persistenceAvailable: false,
  })),
);

export const wishlistFeature = createFeature({
  name: 'wishlist',
  reducer: wishlistReducer,
});
