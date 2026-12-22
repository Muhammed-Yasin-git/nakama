import { TestBed } from '@angular/core/testing';
import type { Action } from '@ngrx/store';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { firstValueFrom, of, Subject, take, throwError, toArray } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { ProductService } from '../../../core/services/product.service';
import { ProductsActions } from './products.actions';
import { ProductsEffects } from './products.effects';
import { selectProductsStatus } from './products.selectors';

describe('ProductsEffects', () => {
  let actions$: Subject<Action>;
  let effects: ProductsEffects;
  let store: MockStore;
  let service: { getMangaProducts: ReturnType<typeof vi.fn>; updateProduct: ReturnType<typeof vi.fn>; createProduct: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    actions$ = new Subject<Action>();
    service = { getMangaProducts: vi.fn(), updateProduct: vi.fn(), createProduct: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        ProductsEffects,
        provideMockActions(() => actions$),
        provideMockStore({ selectors: [{ selector: selectProductsStatus, value: 'idle' }] }),
        { provide: ProductService, useValue: service },
      ],
    });
    effects = TestBed.inject(ProductsEffects);
    store = TestBed.inject(MockStore);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('dispatches started and success actions using ProductService data', async () => {
    const products = [product()];
    service.getMangaProducts.mockReturnValue(of(products));
    const result = firstValueFrom(effects.loadProducts$.pipe(take(2), toArray()));
    actions$.next(ProductsActions.loadProducts());

    await expect(result).resolves.toEqual([
      ProductsActions.productsLoadStarted(),
      ProductsActions.productsLoadSucceeded({ products }),
    ]);
    expect(service.getMangaProducts).toHaveBeenCalledOnce();
  });

  it('converts service errors to a typed failure action', async () => {
    service.getMangaProducts.mockReturnValue(throwError(() => new Error('offline')));
    const result = firstValueFrom(effects.loadProducts$.pipe(take(2), toArray()));
    actions$.next(ProductsActions.loadProducts());

    await expect(result).resolves.toEqual([
      ProductsActions.productsLoadStarted(),
      ProductsActions.productsLoadFailed({ message: 'We could not load the manga catalogue. Please try again.' }),
    ]);
  });

  it('does not repeat the catalogue request after successful loading', () => {
    store.overrideSelector(selectProductsStatus, 'loaded');
    store.refreshState();
    const subscription = effects.loadProducts$.subscribe();

    actions$.next(ProductsActions.loadProducts());

    expect(service.getMangaProducts).not.toHaveBeenCalled();
    subscription.unsubscribe();
  });

  it('persists a batch visibility change and emits one shared-state success action', async () => {
    const updated = { ...product(), isListed: false };
    service.updateProduct.mockReturnValue(of(updated));
    const result = firstValueFrom(effects.changeListing$.pipe(take(1)));
    actions$.next(ProductsActions.productListingChangeRequested({ productIds: [updated.id], isListed: false }));
    await expect(result).resolves.toEqual(ProductsActions.productListingsChanged({ products: [updated] }));
    expect(service.updateProduct).toHaveBeenCalledWith(updated.id, { isListed: false });
  });

  it('reports a failed listing persistence request without claiming success', async () => {
    service.updateProduct.mockReturnValue(throwError(() => new Error('offline')));
    const result = firstValueFrom(effects.changeListing$.pipe(take(1)));
    actions$.next(ProductsActions.productListingChangeRequested({ productIds: ['op-1'], isListed: false }));
    await expect(result).resolves.toEqual(ProductsActions.productListingChangeFailed({ message: 'The product visibility could not be saved. Please retry.' }));
  });
});

function product(): MangaProduct {
  return {
    id: 'op-1', title: 'One Piece, Vol. 1', series: 'One Piece', volume: 1,
    edition: 'English paperback', price: 499, originalPrice: 599, discountPercent: 17,
    coverImage: null, description: '', stock: 4, rating: 4.5, addedAt: '2026-06-01',
    sagaId: 'one-piece', sagaSlug: 'one-piece',
  };
}
