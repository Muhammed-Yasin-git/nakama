import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../../../../core/config/api.config';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../../core/interfaces/order.interface';
import { AdminDashboardDataService } from './admin-dashboard-data.service';

describe('AdminDashboardDataService', () => {
  let http: HttpTestingController;
  let service: AdminDashboardDataService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), AdminDashboardDataService] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AdminDashboardDataService);
  });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('loads the three JSON Server sources in parallel and stores only safe customer summaries', async () => {
    const result = firstValueFrom(service.load());
    const orders = http.expectOne(`${API_BASE_URL}/orders`);
    const products = http.expectOne(`${API_BASE_URL}/products`);
    const users = http.expectOne(`${API_BASE_URL}/users`);
    orders.flush([] as Order[]);
    products.flush([] as MangaProduct[]);
    users.flush([{ id: 'u1', username: 'Reader', email: 'reader@example.test', passwordHash: 'private', createdAt: '2026-12-01T00:00:00Z' }]);
    await expect(result).resolves.toEqual({ orders: [], products: [], customers: [{ id: 'u1', username: 'Reader', role: 'customer', createdAt: '2026-12-01T00:00:00Z' }] });
  });
});

