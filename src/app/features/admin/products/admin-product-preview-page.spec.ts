import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import type { Saga } from '../../../core/interfaces/saga.interface';
import { ProductsActions } from '../../products/state/products.actions';
import { productsAdapter } from '../../products/state/products.reducer';
import { sagasAdapter } from '../../sagas/state/sagas.reducer';
import { SagasActions } from '../../sagas/state/sagas.actions';
import { AdminProductPreviewPage } from './admin-product-preview-page';

describe('AdminProductPreviewPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  function createPage(options: { products?: MangaProduct[]; status?: 'idle' | 'loading' | 'loaded' | 'error'; error?: string | null; returnTo?: string | null } = {}) {
    const productState = productsAdapter.setAll(options.products ?? [], productsAdapter.getInitialState({ status: options.status ?? 'loaded', error: options.error ?? null }));
    const sagaState = sagasAdapter.setAll([saga], sagasAdapter.getInitialState({ status: 'loaded' as const, error: null }));
    TestBed.configureTestingModule({
      imports: [AdminProductPreviewPage],
      providers: [
        provideRouter([]),
        provideMockStore({ initialState: { products: productState, sagas: sagaState } }),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'volume-96' }), queryParamMap: convertToParamMap(options.returnTo ? { returnTo: options.returnTo } : {}) } } },
      ],
    });
    const store = TestBed.inject(MockStore);
    const dispatch = vi.spyOn(store, 'dispatch');
    const fixture = TestBed.createComponent(AdminProductPreviewPage);
    return { fixture, store, dispatch };
  }

  it.each([true, false])('shows the actual fields for listed=%s products', (isListed) => {
    const { fixture } = createPage({ products: [product(isListed)] });
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('One Piece, Vol. 96');
    expect(text).toContain('Whole Cake Island');
    expect(text).toContain('English paperback');
    expect(text).toContain('17%');
    expect(text).toContain(isListed ? 'Listed' : 'Unlisted');
  });

  it('loads products on a direct refresh when state is initially empty', () => {
    const { fixture, store, dispatch } = createPage({ products: [], status: 'idle' });
    fixture.detectChanges();
    expect(dispatch).toHaveBeenCalledWith(ProductsActions.loadProducts());
    expect(dispatch).toHaveBeenCalledWith(SagasActions.loadSagas());
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Loading product preview');

    store.setState({
      products: productsAdapter.setAll([product(true)], productsAdapter.getInitialState({ status: 'loaded', error: null })),
      sagas: sagasAdapter.setAll([saga], sagasAdapter.getInitialState({ status: 'loaded', error: null })),
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('One Piece, Vol. 96');
  });

  it('shows a not-found state for a missing product after successful catalogue load', () => {
    const { fixture } = createPage({ products: [], status: 'loaded' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Product not found');
  });

  it('shows an API error and lets the administrator retry', () => {
    const { fixture, dispatch } = createPage({ products: [], status: 'error', error: 'Local product API unavailable.' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Local product API unavailable.');
    fixture.componentInstance.retry();
    expect(dispatch).toHaveBeenCalledWith(ProductsActions.loadProducts());
  });

  it('keeps Edit product on the matching admin ID and returns to the originating unlisted list', () => {
    const { fixture } = createPage({ products: [product(false)], returnTo: '/admin/products/unlisted' });
    fixture.detectChanges();
    const links = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('a')];
    expect(links.find((link) => link.textContent?.includes('Edit product'))?.getAttribute('href')).toBe('/admin/products/volume-96/edit');
    expect(links.find((link) => link.textContent?.includes('Back to products'))?.getAttribute('href')).toBe('/admin/products/unlisted');
  });
});

const saga: Saga = { id: 'saga-1', name: 'Whole Cake Island', slug: 'whole-cake-island', description: '', coverImage: null, order: 1 };

function product(isListed: boolean): MangaProduct {
  return { id: 'volume-96', title: 'One Piece, Vol. 96', series: 'One Piece', volume: 96, edition: 'English paperback', price: 499, originalPrice: 599, discountPercent: 17, coverImage: '/images/cover.jpg', description: 'A manga volume description.', stock: 4, rating: 4.8, addedAt: '2026-12-22T00:00:00.000Z', sagaId: saga.id, sagaSlug: saga.slug, isListed };
}
