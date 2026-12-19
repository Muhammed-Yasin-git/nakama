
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
    Date.parse(second.addedAt) - Date.parse(first.addedAt),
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
);

export const productsFeature = createFeature({
  name: 'products',
  reducer: productsReducer,
});
