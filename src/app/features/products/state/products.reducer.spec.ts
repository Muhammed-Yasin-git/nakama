import { describe, expect, it } from 'vitest';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { ProductsActions } from './products.actions';
import { productsAdapter, productsReducer } from './products.reducer';

describe('productsReducer', () => {
  it('starts idle with an empty entity collection', () => {
    const state = productsReducer(undefined, { type: '@@init' });

    expect(state.status).toBe('idle');
    expect(productsAdapter.getSelectors().selectAll(state)).toEqual([]);
  });

  it('tracks loading, replaces entities on success, sorts by createdAt, and preserves legacy insertion order', () => {
    const loading = productsReducer(undefined, ProductsActions.productsLoadStarted());
    const products = [product('old', '2026-01-01', '2026-01-01'), product('new', '2026-12-01', '2026-12-01'), product('legacy-b'), product('legacy-a')];
    const loaded = productsReducer(loading, ProductsActions.productsLoadSucceeded({ products }));

    expect(loading.status).toBe('loading');
    expect(loaded.status).toBe('loaded');
    expect(loaded.error).toBeNull();
    expect(productsAdapter.getSelectors().selectAll(loaded).map((item) => item.id)).toEqual(['new', 'old', 'legacy-b', 'legacy-a']);
  });

  it('stores a load error without discarding entity state', () => {
    const loaded = productsReducer(undefined, ProductsActions.productsLoadSucceeded({ products: [product('kept')] }));
    const failed = productsReducer(loaded, ProductsActions.productsLoadFailed({ message: 'Unavailable' }));

    expect(failed.status).toBe('error');
    expect(failed.error).toBe('Unavailable');
    expect(productsAdapter.getSelectors().selectAll(failed).map((item) => item.id)).toEqual(['kept']);
  });

  it('updates visibility in the existing entity collection without deleting products', () => {
    const initial = productsReducer(undefined, ProductsActions.productsLoadSucceeded({ products: [product('kept')] }));
    const unlisted = { ...product('kept'), isListed: false };
    const changed = productsReducer(initial, ProductsActions.productListingsChanged({ products: [unlisted] }));
    expect(productsAdapter.getSelectors().selectAll(changed)).toEqual([unlisted]);
    expect(changed.ids).toEqual(['kept']);
  });
});

function product(id: string, addedAt = '2026-06-01', createdAt?: string): MangaProduct {
  return {
    id,
    title: `Volume ${id}`,
    series: 'One Piece',
    volume: 1,
    edition: 'English paperback',
    price: 499,
    originalPrice: 599,
    discountPercent: 17,
    coverImage: null,
    description: '',
    stock: 4,
    rating: 4.5,
    addedAt,
    createdAt,
    sagaId: 'one-piece',
    sagaSlug: 'one-piece',
  };
}
