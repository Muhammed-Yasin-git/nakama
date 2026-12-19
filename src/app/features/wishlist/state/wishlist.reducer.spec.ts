import { describe, expect, it } from 'vitest';
import { AuthActions } from '../../auth/state/auth.actions';
import { WishlistActions } from './wishlist.actions';
import { initialWishlistState, wishlistReducer } from './wishlist.reducer';

describe('wishlistReducer', () => {
  it('loads a user wishlist, toggles entries, and clears in-memory data on logout', () => {
    const loaded = wishlistReducer(initialWishlistState, WishlistActions.userScopeLoaded({ userId: 'reader-a', productIds: ['a', 'b', 'a'] }));
    expect(loaded.ids).toEqual(['a', 'b']);
    const removed = wishlistReducer(loaded, WishlistActions.productToggled({ productId: 'a' }));
    expect(removed.ids).toEqual(['b']);
    const signedOut = wishlistReducer(removed, AuthActions.logoutRequested());
    expect(signedOut.ids).toEqual([]);
    expect(signedOut.userId).toBeNull();
  });

  it('ignores mutations without an active user', () => {
    expect(wishlistReducer(initialWishlistState, WishlistActions.productToggled({ productId: 'a' })).ids).toEqual([]);
  });
});
