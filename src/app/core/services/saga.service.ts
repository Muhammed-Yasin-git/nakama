import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import type { MangaProduct } from '../interfaces/manga-product.interface';
import type { Saga } from '../interfaces/saga.interface';
import { ProductService } from './product.service';

@Injectable({ providedIn: 'root' })
export class SagaService {
  private readonly http = inject(HttpClient);
  private readonly productService = inject(ProductService);
  private sagasRequest?: Observable<Saga[]>;

  getSagas(): Observable<Saga[]> {
    this.sagasRequest ??= this.http
      .get<Saga[]>(`${API_BASE_URL}/sagas`)
      .pipe(shareReplay({ bufferSize: 1, refCount: true }));
    return this.sagasRequest;
  }

  getSagaBySlug(slug: string): Observable<Saga[]> {
    return this.http.get<Saga[]>(`${API_BASE_URL}/sagas`, { params: { slug } });
  }

  getSagaById(id: string): Observable<Saga[]> {
    return this.http.get<Saga[]>(`${API_BASE_URL}/sagas`, { params: { id } });
  }

  getProductsBySaga(saga: Saga): Observable<MangaProduct[]> {
    return this.productService.getProductsBySaga(saga.id);
  }
}
