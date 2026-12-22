
import { createEntityAdapter, EntityState } from '@ngrx/entity';
import { createFeature, createReducer, on } from '@ngrx/store';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { ProductsActions } from './products.actions';

export type ProductsLoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

export interface ProductsState extends EntityState<MangaProduct> {
  status: ProductsLoadStatus;
  error: string | null;
}

export const productsAdapter = createEntityAdapter<MangaProduct>({
  selectId: (product: MangaProduct) => product.id,
  sortComparer: (first, second) =>
    compareCatalogueAge(first, second),
});

const initialState: ProductsState = productsAdapter.getInitialState({
  status: 'idle',
  error: null,
});

export const productsReducer = createReducer(
  initialState,

  on(ProductsActions.productsLoadStarted, (state) => ({
    ...state,
    status: 'loading' as const,
    error: null,
  })),

  on(ProductsActions.productsLoadSucceeded, (state, { products }) =>
    productsAdapter.setAll(products, {
      ...state,
      status: 'loaded',
      error: null,
    }),
  ),

  on(ProductsActions.productsLoadFailed, (state, { message }) => ({
    ...state,
    status: 'error' as const,
    error: message,
  })),

  on(ProductsActions.productStockUpdated, (state, { productId, stock }) =>
    productsAdapter.updateOne(
      {
        id: productId,
        changes: { stock },
      },
      state,
    ),
  ),
  on(ProductsActions.productListingsChanged, (state, { products }) =>
    productsAdapter.upsertMany(products, { ...state, error: null }),
  ),
  on(ProductsActions.productListingsPartiallyChanged, (state, { products }) =>
    productsAdapter.upsertMany(products, { ...state, error: null }),
  ),
  on(ProductsActions.productCreated, (state, { product }) =>
    productsAdapter.addOne(product, { ...state, error: null }),
  ),
  on(ProductsActions.productUpdated, (state, { product }) =>
    productsAdapter.upsertOne(product, { ...state, error: null }),
  ),
  on(ProductsActions.productListingChangeFailed, (state, { message }) => ({ ...state, error: message })),
  on(ProductsActions.productCreateFailed, (state, { message }) => ({ ...state, error: message })),
  on(ProductsActions.productUpdateFailed, (state, { message }) => ({ ...state, error: message })),
);

export const productsFeature = createFeature({
  name: 'products',
  reducer: productsReducer,
});

function compareCatalogueAge(first: MangaProduct, second: MangaProduct): number {
  const firstTime = first.createdAt ? Date.parse(first.createdAt) : Number.NaN;
  const secondTime = second.createdAt ? Date.parse(second.createdAt) : Number.NaN;
  if (Number.isFinite(firstTime) && Number.isFinite(secondTime)) return secondTime - firstTime;
  if (Number.isFinite(firstTime)) return -1;
  if (Number.isFinite(secondTime)) return 1;
  // Entity adapter stable sorting retains JSON Server insertion order for legacy records.
  return 0;
}
