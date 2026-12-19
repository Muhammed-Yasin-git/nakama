import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, concat, exhaustMap, filter, map, of } from 'rxjs';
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
}
