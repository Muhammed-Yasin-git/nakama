import { createSelector } from '@ngrx/store';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { classifyStock } from '../../../core/utils/stock-classification';
import { productsAdapter, productsFeature, type ProductsState } from './products.reducer';

const entitySelectors = productsAdapter.getSelectors();

/** Read the entity slice using the registered root feature key. */
export const selectAllProducts = createSelector(
  (state: { products: ProductsState }) => state.products,
  entitySelectors.selectAll,
);

/** Missing isListed is intentionally treated as listed for existing JSON Server records. */
export const selectListedProducts = createSelector(
  selectAllProducts,
  (products) => products.filter((product) => product.isListed !== false),
);

export const selectUnlistedProducts = createSelector(
  selectAllProducts,
  (products) => products.filter((product) => product.isListed === false),
);

/** Whole-catalogue low/out-of-stock projection; zero quantities sort first for the KPI view. */
export const selectStockAlertProducts = createSelector(
  selectAllProducts,
  (products) => products.filter((product) => classifyStock(product.stock) !== 'in-stock')
    .sort((left, right) => left.stock - right.stock),
);

export const selectProductCatalogueCounts = createSelector(
  selectAllProducts,
  (products) => ({
    total: products.length,
    listed: products.filter((product) => product.isListed !== false).length,
    unlisted: products.filter((product) => product.isListed === false).length,
    stockAlerts: products.filter((product) => classifyStock(product.stock) !== 'in-stock').length,
  }),
);

export const selectProductEntities = createSelector(
  (state: { products: ProductsState }) => state.products,
  entitySelectors.selectEntities,
);

export const selectProductsStatus = productsFeature.selectStatus;
export const selectProductsError = productsFeature.selectError;
export const selectProductsLoading = createSelector(
  selectProductsStatus,
  (status) => status === 'idle' || status === 'loading',
);
export const selectProductsHasError = createSelector(selectProductsStatus, (status) => status === 'error');
export const selectProductsLoaded = createSelector(selectProductsStatus, (status) => status === 'loaded');
export const selectProductsResolved = createSelector(
  selectProductsStatus,
  (status) => status === 'loaded' || status === 'error',
);

export const selectProductById = (productId: string) =>
  createSelector(selectProductEntities, (entities): MangaProduct | null => entities[productId] ?? null);

export const selectListedProductById = (productId: string) =>
  createSelector(selectProductById(productId), (product) => product?.isListed === false ? null : product);

export const selectProductsBySagaId = (sagaId: string) =>
  createSelector(selectListedProducts, (products) => products.filter((product) => product.sagaId === sagaId));
