import { createSelector } from '@ngrx/store';
import { wishlistAdapter, wishlistFeature } from './wishlist.reducer';

const entitySelectors = wishlistAdapter.getSelectors();
export const selectWishlistState = wishlistFeature.selectWishlistState;
export const selectAllWishlistProductIds = createSelector(selectWishlistState, entitySelectors.selectAll);
export const selectWishlistEntities = createSelector(selectWishlistState, entitySelectors.selectEntities);
export const selectWishlistCount = createSelector(selectAllWishlistProductIds, (ids) => ids.length);
export const selectWishlistUserId = wishlistFeature.selectUserId;
export const selectWishlistHydrated = wishlistFeature.selectHydrated;
export const selectWishlistPersistenceAvailable = wishlistFeature.selectPersistenceAvailable;
