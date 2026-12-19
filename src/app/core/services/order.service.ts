
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  catchError,
  concatMap,
  defer,
  from,
  map,
  Observable,
  switchMap,
  throwError,
  toArray,
} from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import type { CreateOrderRequest, Order } from '../interfaces/order.interface';
import type { MangaProduct } from '../interfaces/manga-product.interface';
import { ProductService } from './product.service';

export interface OrderIdentity {
  id: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
}

export interface CancellationResult {
  order: Order;
  updatedProducts: MangaProduct[];
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly productService = inject(ProductService);

  prepareOrderIdentity(): Observable<OrderIdentity> {
    const createdAt = new Date();
    const dayStart = new Date(createdAt);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(createdAt);
    dayEnd.setHours(23, 59, 59, 999);

    const dateCode = `${createdAt.getFullYear()}${String(
      createdAt.getMonth() + 1,
    ).padStart(2, '0')}${String(createdAt.getDate()).padStart(2, '0')}`;

    return this.http
      .get<Order[]>(`${API_BASE_URL}/orders`, {
        params: {
          createdAt_gte: dayStart.toISOString(),
          createdAt_lte: dayEnd.toISOString(),
        },
      })
      .pipe(
        map((orders) => {
          const prefix = `NK-${dateCode}-`;

          const sequence =
            orders.reduce((maximum, order) => {
              if (!order.orderNumber.startsWith(prefix)) return maximum;

              const number = Number(order.orderNumber.slice(prefix.length));

              return Number.isInteger(number)
                ? Math.max(maximum, number)
                : maximum;
            }, 0) + 1;

          const timestamp = createdAt.toISOString();

          return {
            id: globalThis.crypto.randomUUID(),
            orderNumber: `${prefix}${String(sequence).padStart(3, '0')}`,
            createdAt: timestamp,
            updatedAt: timestamp,
          } satisfies OrderIdentity;
        }),
      );
  }

  submitOrder(
    request: CreateOrderRequest,
    identity: OrderIdentity,
  ): Observable<Order> {
    return this.http.post<Order>(`${API_BASE_URL}/orders`, {
      ...request,
      ...identity,
    });
  }

  getOrdersForUser(userId: string): Observable<Order[]> {
    return this.http
      .get<Order[]>(`${API_BASE_URL}/orders`, { params: { userId } })
      .pipe(map((orders) => orders.filter((order) => order.userId === userId)));
  }

  getOrderForUser(orderId: string, userId: string): Observable<Order | null> {
    return this.http
      .get<Order[]>(`${API_BASE_URL}/orders`, {
        params: { id: orderId, userId },
      })
      .pipe(
        map(
          (orders) =>
            orders.find(
              (order) => order.id === orderId && order.userId === userId,
            ) ?? null,
        ),
      );
  }

  cancelOrder(
    orderId: string,
    userId: string,
    reason: string,
  ): Observable<CancellationResult> {
    const trimmedReason = reason.trim();

    if (!trimmedReason) {
      return throwError(() => new Error('Enter a cancellation reason.'));
    }

    return this.getOrderForUser(orderId, userId).pipe(
      switchMap((order) => {
        if (!order) {
          return throwError(
            () => new Error('This order could not be found in your account.'),
          );
        }

        if (order.status !== 'placed' && order.status !== 'confirmed') {
          return throwError(
            () => new Error('This order can no longer be cancelled.'),
          );
        }

        return defer(() => {
          const originalProducts: MangaProduct[] = [];
          const updatedProducts: MangaProduct[] = [];

          const restoreStock$ = from(order.items).pipe(
            concatMap((item) =>
              this.productService
                .getMangaProductById(item.productId)
                .pipe(
                  switchMap((product) => {
                    if (!product) {
                      return throwError(
                        () =>
                          new Error(
                            `A product in this order could not be found.`,
                          ),
                      );
                    }

                    if (
                      !Number.isInteger(product.stock) ||
                      product.stock < 0 ||
                      !Number.isInteger(item.quantity) ||
                      item.quantity <= 0
                    ) {
                      return throwError(
                        () => new Error('Invalid product stock information.'),
                      );
                    }

                    return this.productService
                      .updateProductStock(
                        product.id,
                        product.stock + item.quantity,
                      )
                      .pipe(
                        map((updatedProduct) => {
                          originalProducts.push(product);
                          updatedProducts.push(updatedProduct);

                          return updatedProduct;
                        }),
                      );
                  }),
                ),
            ),
            toArray(),
          );

          return restoreStock$.pipe(
            switchMap(() => {
              const cancelledAt = new Date().toISOString();

              return this.http
                .patch<Order>(
                  `${API_BASE_URL}/orders/${encodeURIComponent(order.id)}`,
                  {
                    status: 'cancelled',
                    cancellation: {
                      reason: trimmedReason,
                      cancelledAt,
                    },
                    updatedAt: cancelledAt,
                  },
                )
                .pipe(
                  map((updatedOrder) => {
                    if (
                      updatedOrder.userId !== userId ||
                      updatedOrder.id !== orderId ||
                      updatedOrder.status !== 'cancelled'
                    ) {
                      throw new Error(
                        'The updated order could not be verified for your account.',
                      );
                    }

                    return {
                      order: {
                        ...updatedOrder,
                        payment: order.payment,
                      },
                      updatedProducts,
                    };
                  }),
                );
            }),
            catchError((error: unknown) =>
              this.rollbackStock(originalProducts).pipe(
                switchMap(() => throwError(() => error)),
              ),
            ),
          );
        });
      }),
    );
  }

  private rollbackStock(products: MangaProduct[]): Observable<void> {
    if (products.length === 0) {
      return from([undefined]);
    }

    return from(products).pipe(
      concatMap((product) =>
        this.productService.updateProductStock(product.id, product.stock),
      ),
      toArray(),
      map(() => undefined),
    );
  }
}
