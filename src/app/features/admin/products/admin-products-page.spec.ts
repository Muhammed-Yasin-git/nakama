import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { Actions } from '@ngrx/effects';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { of, Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import { productsAdapter } from '../../products/state/products.reducer';
import { sagasAdapter } from '../../sagas/state/sagas.reducer';
import { AdminProductsPage } from './admin-products-page';

describe('AdminProductsPage preview navigation', () => {
  afterEach(() => TestBed.resetTestingModule());

  function createPage(unlisted: boolean, products: MangaProduct[] = []) {
    const productState = productsAdapter.setAll(products, productsAdapter.getInitialState({ status: 'loaded' as const, error: null }));
    TestBed.configureTestingModule({
      imports: [AdminProductsPage],
      providers: [
        provideRouter([]),
        provideMockStore({ initialState: {
          products: productState,
          sagas: sagasAdapter.getInitialState({ status: 'loaded' as const, error: null }),
        } }),
        { provide: Actions, useValue: new Subject() },
        { provide: ActivatedRoute, useValue: { data: of({ unlisted }), queryParamMap: of(convertToParamMap({})) } },
      ],
    });
    const fixture = TestBed.createComponent(AdminProductsPage);
    return fixture;
  }

  it.each([true, false])('sends View for listed=%s to the admin preview with the product ID', async (unlisted) => {
    const fixture = createPage(unlisted);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.componentInstance.handleRowAction('view', product('volume-96', !unlisted));
    expect(navigate).toHaveBeenCalledWith(['/admin/products/preview', 'volume-96'], {
      queryParams: { returnTo: unlisted ? '/admin/products/unlisted' : '/admin/products' },
    });
  });

  it('defaults to Newest first and exposes the required non-alphabetical sorting options', () => {
    const fixture = createPage(false);
    const page = fixture.componentInstance;
    expect(page.sort()).toBe('newest');
    expect(page.sortOptions.map(({ label }) => label)).toEqual([
      'Newest first', 'Oldest first', 'Volume: 1 → Last', 'Volume: Last → 1',
      'Original price: low to high', 'Original price: high to low',
      'Discounted price: low to high', 'Discounted price: high to low',
      'Stock: low to high', 'Stock: high to low',
    ]);
  });

  it('shows bulk action labels with counts for only the selected products eligible for each action', () => {
    const fixture = createPage(false, [product('listed-a', true), product('listed-b', true), product('unlisted-a', false)]);
    fixture.detectChanges();
    fixture.componentInstance.selectedIds.set(new Set(['listed-a', 'listed-b', 'unlisted-a']));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unlist selected (2)');
    expect(fixture.nativeElement.textContent).toContain('Relist selected (1)');
  });
});

function product(id: string, isListed: boolean): MangaProduct {
  return { id, title: 'One Piece, Vol. 96', series: 'One Piece', volume: 96, edition: 'English paperback', price: 499, originalPrice: 599, discountPercent: 17, coverImage: null, description: '', stock: 4, rating: 4.9, addedAt: '2026-12-21', sagaId: 'saga', sagaSlug: 'whole-cake-island', isListed };
}
