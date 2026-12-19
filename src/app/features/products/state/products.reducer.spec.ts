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

  it('tracks loading, replaces entities on success, and sorts newest first', () => {
    const loading = productsReducer(undefined, ProductsActions.productsLoadStarted());
    const products = [product('old', '2026-01-01'), product('new', '2026-12-01')];
    const loaded = productsReducer(loading, ProductsActions.productsLoadSucceeded({ products }));

    expect(loading.status).toBe('loading');
    expect(loaded.status).toBe('loaded');
    expect(loaded.error).toBeNull();
    expect(productsAdapter.getSelectors().selectAll(loaded).map((item) => item.id)).toEqual(['new', 'old']);
  });

  it('stores a load error without discarding entity state', () => {
    const loaded = productsReducer(undefined, ProductsActions.productsLoadSucceeded({ products: [product('kept')] }));
    const failed = productsReducer(loaded, ProductsActions.productsLoadFailed({ message: 'Unavailable' }));

    expect(failed.status).toBe('error');
    expect(failed.error).toBe('Unavailable');
    expect(productsAdapter.getSelectors().selectAll(failed).map((item) => item.id)).toEqual(['kept']);
  });
});

function product(id: string, addedAt = '2026-06-01'): MangaProduct {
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
    sagaId: 'one-piece',
    sagaSlug: 'one-piece',
  };
}
