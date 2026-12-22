import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, concat, exhaustMap, filter, forkJoin, map, of } from 'rxjs';
import { concatLatestFrom } from '@ngrx/operators';
import { ProductService } from '../../../core/services/product.service';
import { ProductsActions } from './products.actions';
import { selectProductsStatus } from './products.selectors';

@Injectable()
export class ProductsEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly productService = inject(ProductService);

  readonly loadProducts$ = createEffect(() => this.actions$.pipe(
    ofType(ProductsActions.loadProducts),
    concatLatestFrom(() => this.store.select(selectProductsStatus)),
    filter(([, status]) => status === 'idle' || status === 'error'),
    exhaustMap(() => concat(
      of(ProductsActions.productsLoadStarted()),
      this.productService.getMangaProducts().pipe(
        map((products) => ProductsActions.productsLoadSucceeded({ products })),
        catchError(() => of(ProductsActions.productsLoadFailed({
          message: 'We could not load the manga catalogue. Please try again.',
        }))),
      ),
    )),
  ));

  readonly changeListing$ = createEffect(() => this.actions$.pipe(
    ofType(ProductsActions.productListingChangeRequested),
    filter(({ productIds }) => productIds.length > 0),
    exhaustMap(({ productIds, isListed }) => forkJoin(
      productIds.map((productId) => this.productService.updateProduct(productId, { isListed }).pipe(
        map((product) => ({ product, failedProductId: null as string | null })),
        catchError(() => of({ product: null, failedProductId: productId })),
      )),
    ).pipe(map((results) => {
      const products = results.flatMap((result) => result.product ? [result.product] : []);
      const failedProductIds = results.flatMap((result) => result.failedProductId ? [result.failedProductId] : []);
      if (products.length && failedProductIds.length) return ProductsActions.productListingsPartiallyChanged({ products, failedProductIds });
      if (products.length) return ProductsActions.productListingsChanged({ products });
      return ProductsActions.productListingChangeFailed({ message: 'The product visibility could not be saved. Please retry.' });
    }))),
  ));

  readonly createProduct$ = createEffect(() => this.actions$.pipe(
    ofType(ProductsActions.productCreateRequested),
    exhaustMap(({ product }) => this.productService.createProduct(product).pipe(
      map((created) => ProductsActions.productCreated({ product: created })),
      catchError(() => of(ProductsActions.productCreateFailed({ message: 'The product could not be created. Please retry.' }))),
    )),
  ));

  readonly updateProduct$ = createEffect(() => this.actions$.pipe(
    ofType(ProductsActions.productUpdateRequested),
    exhaustMap(({ productId, changes }) => this.productService.updateProduct(productId, changes).pipe(
      map((product) => ProductsActions.productUpdated({ product })),
      catchError(() => of(ProductsActions.productUpdateFailed({ message: 'The product could not be saved. Please retry.' }))),
    )),
  ));
}
