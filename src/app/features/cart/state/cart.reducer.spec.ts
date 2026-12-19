import { describe, expect, it } from 'vitest';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { CartActions } from './cart.actions';
import { cartReducer, initialCartState, MAX_PRODUCT_QUANTITY } from './cart.reducer';

const manga: MangaProduct = {
  id: 'one-piece-47', title: 'One Piece, Vol. 47', series: 'One Piece', volume: 47,
  edition: 'English paperback', price: 499, originalPrice: 599, discountPercent: 17,
  coverImage: '/images/one-piece-47.jpg', description: '', stock: 20, rating: 4.8,
  addedAt: '2026-01-01T00:00:00.000Z', sagaId: 'one-piece', sagaSlug: 'one-piece',
};

describe('cartReducer', () => {
  it('hydrates only the requested user scope and clears on logout', () => {
    const loaded = cartReducer(initialCartState, CartActions.userScopeLoaded({
      userId: 'reader-a', items: [{ product: manga, quantity: 2 }],
    }));
    expect(loaded.userId).toBe('reader-a');
    expect(loaded.ids).toEqual([manga.id]);
    expect(loaded.hydrated).toBe(true);

    const cleared = cartReducer(loaded, AuthActions.logoutRequested());
    expect(cleared.userId).toBeNull();
    expect(cleared.ids).toEqual([]);
    expect(cleared.hydrated).toBe(false);
  });

  it('enforces stock and the five-unit per-product limit', () => {
    const loaded = cartReducer(initialCartState, CartActions.userScopeLoaded({ userId: 'reader-a', items: [] }));
    const capped = cartReducer(loaded, CartActions.addProductRequested({ product: manga, quantity: 8 }));
    expect(capped.entities[manga.id]?.quantity).toBe(MAX_PRODUCT_QUANTITY);
    expect(capped.notice).toBe('quantity-limited');

    const limitedStock = { ...manga, id: 'low-stock', stock: 2 };
    const withStockLimit = cartReducer(capped, CartActions.addProductRequested({ product: limitedStock, quantity: 5 }));
    expect(withStockLimit.entities[limitedStock.id]?.quantity).toBe(2);
  });

  it('rejects mutations without a user and out-of-stock additions', () => {
    expect(cartReducer(initialCartState, CartActions.addProductRequested({ product: manga })).notice).toBe('requires-user');
    const loaded = cartReducer(initialCartState, CartActions.userScopeLoaded({ userId: 'reader-a', items: [] }));
    expect(cartReducer(loaded, CartActions.addProductRequested({ product: { ...manga, stock: 0 } })).notice).toBe('out-of-stock');
  });

  it('updates quantity within the available stock and supports remove and clear', () => {
    const loaded = cartReducer(initialCartState, CartActions.userScopeLoaded({ userId: 'reader-a', items: [{ product: manga, quantity: 2 }] }));
    const clamped = cartReducer(loaded, CartActions.quantityChanged({ productId: manga.id, quantity: 10, currentStock: 3 }));
    expect(clamped.entities[manga.id]?.quantity).toBe(3);
    const removed = cartReducer(clamped, CartActions.itemRemoved({ productId: manga.id }));
    expect(removed.ids).toEqual([]);
    const readded = cartReducer(loaded, CartActions.cartCleared());
    expect(readded.ids).toEqual([]);
  });
});
