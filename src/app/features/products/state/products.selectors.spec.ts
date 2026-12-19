import { describe, expect, it } from 'vitest';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { productsAdapter, productsReducer, type ProductsState } from './products.reducer';
import { selectAllProducts, selectProductById, selectProductsBySagaId } from './products.selectors';

describe('product selectors', () => {
  const products = [product('op-1', 'one-piece'), product('bleach-1', 'bleach')];
  const featureState = productsAdapter.setAll(
    products,
    productsReducer(undefined, { type: '@@init' }),
  );
  const state: { products: ProductsState } = { products: featureState };

  it('selects the catalogue in adapter order', () => {
    expect(selectAllProducts(state).map((item) => item.id)).toEqual(['op-1', 'bleach-1']);
  });

  it('selects an individual product by its actual ID', () => {
    expect(selectProductById('bleach-1')(state)?.series).toBe('Bleach');
    expect(selectProductById('missing')(state)).toBeNull();
  });

  it('selects products by saga relationship ID', () => {
    expect(selectProductsBySagaId('one-piece')(state).map((item) => item.id)).toEqual(['op-1']);
  });
});

function product(id: string, sagaId: string): MangaProduct {
  const series = sagaId === 'one-piece' ? 'One Piece' : 'Bleach';
  return {
    id,
    title: `${series}, Vol. 1`,
    series,
    volume: 1,
    edition: 'English paperback',
    price: 499,
    originalPrice: 599,
    discountPercent: 17,
    coverImage: null,
    description: '',
    stock: 4,
    rating: 4.5,
    addedAt: '2026-06-01',
    sagaId,
    sagaSlug: sagaId,
  };
}
