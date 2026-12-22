import { describe, expect, it } from 'vitest';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { productsAdapter, productsReducer, type ProductsState } from './products.reducer';
import { selectAllProducts, selectListedProductById, selectListedProducts, selectProductById, selectProductCatalogueCounts, selectProductsBySagaId, selectStockAlertProducts, selectUnlistedProducts } from './products.selectors';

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

  it('treats missing visibility as listed and derives unlisted rows and whole-catalogue counts', () => {
    const unlisted = { ...product('naruto-1', 'naruto'), isListed: false };
    const withVisibility = productsAdapter.setAll([...products, unlisted], featureState);
    const visibilityState: { products: ProductsState } = { products: withVisibility };
    expect(selectListedProducts(visibilityState).map((item) => item.id)).toEqual(['op-1', 'bleach-1']);
    expect(selectUnlistedProducts(visibilityState).map((item) => item.id)).toEqual(['naruto-1']);
    expect(selectListedProductById('naruto-1')(visibilityState)).toBeNull();
    expect(selectProductCatalogueCounts(visibilityState)).toEqual({ total: 3, listed: 2, unlisted: 1, stockAlerts: 3 });
  });

  it('derives all low and out-of-stock products from the full catalogue and puts zero stock first', () => {
    const stocked = [product('healthy', 'one-piece'), product('one-left', 'bleach'), { ...product('empty', 'bleach'), stock: 0 }, { ...product('five-left', 'one-piece'), stock: 5 }];
    stocked[0] = { ...stocked[0], stock: 6 };
    stocked[1] = { ...stocked[1], stock: 1 };
    const stockState: { products: ProductsState } = { products: productsAdapter.setAll(stocked, featureState) };
    expect(selectStockAlertProducts(stockState).map((item) => item.id)).toEqual(['empty', 'one-left', 'five-left']);
    expect(selectProductCatalogueCounts(stockState).stockAlerts).toBe(3);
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
