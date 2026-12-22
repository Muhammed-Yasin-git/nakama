import { createSelector } from '@ngrx/store';
import { wishlistAdapter, wishlistFeature, type WishlistState } from './wishlist.reducer';

/** Select the feature through its registered root key for reliable derived selectors. */
export const selectWishlistState = (state: { wishlist: WishlistState }) => state.wishlist;
const entitySelectors = wishlistAdapter.getSelectors();
export const selectAllWishlistProductIds = createSelector(selectWishlistState, entitySelectors.selectAll);
export const selectWishlistEntities = createSelector(selectWishlistState, entitySelectors.selectEntities);
export const selectWishlistCount = createSelector(selectAllWishlistProductIds, (ids) => ids.length);
export const selectWishlistUserId = wishlistFeature.selectUserId;
export const selectWishlistHydrated = wishlistFeature.selectHydrated;
export const selectWishlistPersistenceAvailable = wishlistFeature.selectPersistenceAvailable;
