import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import type { Action } from '@ngrx/store';
import { firstValueFrom, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CartItem } from '../../../core/interfaces/cart-item.interface';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { UserScopedPersistenceService } from '../../../core/services/user-scoped-persistence.service';
import { AuthActions } from '../../auth/state/auth.actions';
import { CartActions } from './cart.actions';
import { CartEffects } from './cart.effects';
import { initialCartState } from './cart.reducer';
import { selectAllCartItems, selectCartUserId } from './cart.selectors';

describe('CartEffects', () => {
  let actions: Subject<Action>;
  let effects: CartEffects;
  let persistence: { loadCart: ReturnType<typeof vi.fn>; saveCart: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    actions = new Subject<Action>();
    persistence = { loadCart: vi.fn(() => [] as CartItem[]), saveCart: vi.fn(() => true) };
    TestBed.configureTestingModule({
      providers: [
        CartEffects,
        provideMockActions(() => actions.asObservable()),
        provideMockStore({
          initialState: { cart: initialCartState },
          selectors: [
            { selector: selectCartUserId, value: 'reader-a' },
            { selector: selectAllCartItems, value: [ { product: product(), quantity: 2 } ] },
          ],
        }),
        { provide: UserScopedPersistenceService, useValue: persistence },
      ],
    });
    effects = TestBed.inject(CartEffects);
  });

  afterEach(() => {
    TestBed.inject(MockStore).resetSelectors();
    TestBed.resetTestingModule();
  });

  it('loads only the authenticated users scoped cart after session restoration', async () => {
    const user = { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' as const };
    const items: CartItem[] = [{ product: product(), quantity: 1 }];
    persistence.loadCart.mockReturnValueOnce(items);
    const result = firstValueFrom(effects.restoreForUser$);
    actions.next(AuthActions.sessionRestored({ user }));
    expect(await result).toEqual(CartActions.userScopeLoaded({ userId: user.id, items }));
    expect(persistence.loadCart).toHaveBeenCalledWith(user.id);
  });

  it('does not load cart data for a signed-out session', async () => {
    const result = firstValueFrom(effects.restoreForUser$);
    actions.next(AuthActions.sessionRestored({ user: null }));
    expect(await result).toEqual(CartActions.userScopeLoaded({ userId: null, items: [] }));
    expect(persistence.loadCart).not.toHaveBeenCalled();
  });

  it('persists mutations only to the active users scoped cart key', async () => {
    const result = firstValueFrom(effects.persistChanges$);
    actions.next(CartActions.cartCleared());
    expect(await result).toEqual(CartActions.persistenceSucceeded());
    expect(persistence.saveCart).toHaveBeenCalledWith('reader-a', [{ product: product(), quantity: 2 }]);
  });
});

function product(): MangaProduct {
  return {
    id: 'p1', title: 'Volume 1', series: 'Series', volume: 1, edition: 'Paperback',
    price: 400, originalPrice: 500, discountPercent: 20, coverImage: null, description: '',
    stock: 5, rating: 4, addedAt: '2026-01-01T00:00:00.000Z', sagaId: 'saga', sagaSlug: 'saga',
  };
}
