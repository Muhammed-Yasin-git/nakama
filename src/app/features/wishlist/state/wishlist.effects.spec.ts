import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { Subject, firstValueFrom } from 'rxjs';
import type { Action } from '@ngrx/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UserScopedPersistenceService } from '../../../core/services/user-scoped-persistence.service';
import { AuthActions } from '../../auth/state/auth.actions';
import { WishlistActions } from './wishlist.actions';
import { WishlistEffects } from './wishlist.effects';
import { selectAllWishlistProductIds, selectWishlistUserId } from './wishlist.selectors';

describe('WishlistEffects', () => {
  let actions: Subject<Action>;
  let effects: WishlistEffects;
  let persistence: { loadWishlist: ReturnType<typeof vi.fn>; saveWishlist: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    actions = new Subject<Action>();
    persistence = { loadWishlist: vi.fn(() => ['product-a']), saveWishlist: vi.fn(() => true) };
    TestBed.configureTestingModule({
      providers: [
        WishlistEffects,
        provideMockActions(() => actions.asObservable()),
        provideMockStore({ selectors: [
          { selector: selectWishlistUserId, value: 'reader-a' },
          { selector: selectAllWishlistProductIds, value: ['product-a'] },
        ] }),
        { provide: UserScopedPersistenceService, useValue: persistence },
      ],
    });
    effects = TestBed.inject(WishlistEffects);
  });

  afterEach(() => {
    TestBed.inject(MockStore).resetSelectors();
    TestBed.resetTestingModule();
  });

  it('restores the wishlist only for the authenticated account', async () => {
    const user = { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' as const };
    const result = firstValueFrom(effects.restoreForUser$);
    actions.next(AuthActions.loginSucceeded({ user }));
    expect(await result).toEqual(WishlistActions.userScopeLoaded({ userId: user.id, productIds: ['product-a'] }));
    expect(persistence.loadWishlist).toHaveBeenCalledWith(user.id);
  });

  it('persists mutations to the active users scoped wishlist', async () => {
    const result = firstValueFrom(effects.persistChanges$);
    actions.next(WishlistActions.productRemoved({ productId: 'product-a' }));
    expect(await result).toEqual(WishlistActions.persistenceSucceeded());
    expect(persistence.saveWishlist).toHaveBeenCalledWith('reader-a', ['product-a']);
  });
});
