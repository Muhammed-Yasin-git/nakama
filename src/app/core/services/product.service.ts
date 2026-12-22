
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import type { MangaProduct } from '../interfaces/manga-product.interface';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);

  getMangaProducts(): Observable<MangaProduct[]> {
    // Preserve JSON Server insertion order so records without createdAt have a stable legacy fallback.
    return this.http.get<MangaProduct[]>(`${API_BASE_URL}/products`);
  }

  getProductsBySaga(sagaId: string): Observable<MangaProduct[]> {
    return this.http.get<MangaProduct[]>(`${API_BASE_URL}/products`, {
      params: { sagaId },
    });
  }

  getMangaProductById(id: string): Observable<MangaProduct | null> {
    return this.http
      .get<MangaProduct[]>(`${API_BASE_URL}/products`, {
        params: { id },
      })
      .pipe(map((products) => products[0] ?? null));
  }

  updateProductStock(
    productId: string,
    stock: number,
  ): Observable<MangaProduct> {
    return this.http.patch<MangaProduct>(
      `${API_BASE_URL}/products/${encodeURIComponent(productId)}`,
      { stock },
    );
  }

  /** JSON Server remains the prototype source of truth for product edits. */
  updateProduct(productId: string, changes: Partial<MangaProduct>): Observable<MangaProduct> {
    return this.http.patch<MangaProduct>(
      `${API_BASE_URL}/products/${encodeURIComponent(productId)}`,
      changes,
    );
  }

  createProduct(product: MangaProduct): Observable<MangaProduct> {
    return this.http.post<MangaProduct>(`${API_BASE_URL}/products`, product);
  }
}
