import { describe, expect, it } from 'vitest';
import { WishlistActions } from './wishlist.actions';
import { initialWishlistState, wishlistReducer } from './wishlist.reducer';
import { selectAllWishlistProductIds, selectWishlistCount } from './wishlist.selectors';

describe('wishlist selectors', () => {
  it('returns saved product IDs and count', () => {
    const wishlist = wishlistReducer(initialWishlistState, WishlistActions.userScopeLoaded({ userId: 'reader-a', productIds: ['a', 'b'] }));
    const state = { wishlist };
    expect(selectAllWishlistProductIds(state)).toEqual(['a', 'b']);
    expect(selectWishlistCount(state)).toBe(2);
  });
});
