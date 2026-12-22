import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { MangaProduct } from '../interfaces/manga-product.interface';
import { ProductService } from './product.service';

describe('ProductService', () => {
  let service: ProductService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProductService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('preserves JSON Server catalogue order for legacy records without createdAt', () => {
    const response = [product('catalogue-first', '2030-01-01'), product('catalogue-second', '2020-01-01')];
    let result: MangaProduct[] = [];
    service.getMangaProducts().subscribe((products) => result = products);
    const request = http.expectOne('http://localhost:3000/products');
    request.flush(response);
    expect(result.map(({ id }) => id)).toEqual(['catalogue-first', 'catalogue-second']);
  });
});

function product(id: string, addedAt: string): MangaProduct {
  return { id, title: id, series: 'One Piece', volume: 1, edition: 'Paperback', price: 499, originalPrice: 599, discountPercent: 17, coverImage: null, description: '', stock: 4, rating: 4.5, addedAt, sagaId: 'one-piece', sagaSlug: 'one-piece' };
}
