import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';
import { API_BASE_URL } from '../../../../core/config/api.config';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../../core/interfaces/order.interface';
import type { User } from '../../../../core/interfaces/user.interface';
import type { AdminDashboardData } from '../models/admin-dashboard.models';
import { mapDashboardCustomer } from '../utils/admin-dashboard.utils';

type DashboardUserRecord = Pick<User, 'id' | 'username' | 'createdAt'> & { role?: unknown };

@Injectable({ providedIn: 'root' })
export class AdminDashboardDataService {
  private readonly http = inject(HttpClient);

  /** Fetch independent JSON Server collections concurrently; only a password-free summary is returned for users. */
  load(): Observable<AdminDashboardData> {
    return forkJoin({
      orders: this.http.get<Order[]>(`${API_BASE_URL}/orders`),
      products: this.http.get<MangaProduct[]>(`${API_BASE_URL}/products`),
      users: this.http.get<DashboardUserRecord[]>(`${API_BASE_URL}/users`),
    }).pipe(map(({ orders, products, users }) => {
      // JSON Server returns full user records, but credentials are discarded synchronously before state dispatch.
      return { orders, products, customers: users.map(mapDashboardCustomer) };
    }));
  }
}

