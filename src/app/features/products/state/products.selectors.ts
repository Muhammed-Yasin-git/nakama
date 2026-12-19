import { createSelector } from '@ngrx/store';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { productsAdapter, productsFeature } from './products.reducer';

const entitySelectors = productsAdapter.getSelectors();

export const selectAllProducts = createSelector(
  productsFeature.selectProductsState,
  entitySelectors.selectAll,
);

export const selectProductEntities = createSelector(
  productsFeature.selectProductsState,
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

export const selectProductsBySagaId = (sagaId: string) =>
  createSelector(selectAllProducts, (products) => products.filter((product) => product.sagaId === sagaId));
