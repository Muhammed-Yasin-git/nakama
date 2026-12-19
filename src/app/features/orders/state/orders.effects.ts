
import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { concatLatestFrom } from '@ngrx/operators';
import {
  catchError,
  concat,
  exhaustMap,
  from,
  map,
  Observable,
  of,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';

import { OrderService } from '../../../core/services/order.service';
import { AuthActions } from '../../auth/state/auth.actions';
import { selectCurrentUser } from '../../auth/state/auth.selectors';
import { OrdersActions } from './orders.actions';
import { ProductsActions } from '../../products/state/products.actions';
import { NotificationService } from '../../../shared/notifications/notification.service';

@Injectable()
export class OrdersEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly orderService = inject(OrderService);
  private readonly notifications = inject(NotificationService);

  readonly loadOrders$ = createEffect(() =>
    this.actions$.pipe(
      ofType(OrdersActions.loadRequested),
      concatLatestFrom(() => this.store.select(selectCurrentUser)),
      switchMap(([, user]) => {
        if (!user) {
          return of(
            OrdersActions.loadFailed({
              userId: null,
              message: 'Sign in to view your orders.',
            }),
          );
        }

        return concat(
          of(OrdersActions.loadStarted({ userId: user.id })),
          this.orderService.getOrdersForUser(user.id).pipe(
            takeUntil(this.sessionChanged$()),
            map((orders) =>
              OrdersActions.loadSucceeded({
                userId: user.id,
                orders,
              }),
            ),
            catchError((error: unknown) =>
              of(
                OrdersActions.loadFailed({
                  userId: user.id,
                  message: orderErrorMessage(error),
                }),
              ),
            ),
          ),
        );
      }),
    ),
  );

  readonly loadOrderDetail$ = createEffect(() =>
    this.actions$.pipe(
      ofType(OrdersActions.detailRequested),
      concatLatestFrom(() => this.store.select(selectCurrentUser)),
      switchMap(([{ orderId }, user]) => {
        if (!user) {
          return of(
            OrdersActions.detailFailed({
              userId: null,
              orderId,
              message: 'Sign in to view this order.',
            }),
          );
        }

        return concat(
          of(
            OrdersActions.detailStarted({
              userId: user.id,
              orderId,
            }),
          ),
          this.orderService.getOrderForUser(orderId, user.id).pipe(
            takeUntil(this.sessionChanged$()),
            map((order) =>
              OrdersActions.detailSucceeded({
                userId: user.id,
                orderId,
                order,
              }),
            ),
            catchError((error: unknown) =>
              of(
                OrdersActions.detailFailed({
                  userId: user.id,
                  orderId,
                  message: orderErrorMessage(error),
                }),
              ),
            ),
          ),
        );
      }),
    ),
  );

  readonly cancelOrder$ = createEffect(() =>
    this.actions$.pipe(
      ofType(OrdersActions.cancellationRequested),
      concatLatestFrom(() => this.store.select(selectCurrentUser)),
      exhaustMap(([{ orderId, request }, user]) => {
        const reason = request.reason.trim();

        if (!request.confirmed || !reason) {
          return of(
            OrdersActions.cancellationFailed({
              orderId,
              message:
                'Enter a reason and confirm cancellation to continue.',
            }),
          );
        }

        if (!user) {
          return of(
            OrdersActions.cancellationFailed({
              orderId,
              message: 'Sign in again before cancelling this order.',
            }),
          );
        }

        return this.orderService
          .cancelOrder(orderId, user.id, reason)
          .pipe(
            switchMap((result) =>
              concat(
                of(
                  OrdersActions.cancellationSucceeded({
                    userId: user.id,
                    order: result.order,
                  }),
                ),
                from(result.updatedProducts).pipe(
                  map((product) =>
                    ProductsActions.productStockUpdated({
                      productId: product.id,
                      stock: product.stock,
                    }),
                  ),
                ),
              ),
            ),
            catchError((error: unknown) =>
              of(
                OrdersActions.cancellationFailed({
                  orderId,
                  message: cancellationErrorMessage(error),
                }),
              ),
            ),
          );
      }),
    ),
  );

  readonly clearOrdersOnLogout$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.logoutSucceeded),
      map(() => OrdersActions.stateCleared()),
    ),
  );

  readonly notifyCancellation$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(OrdersActions.cancellationSucceeded),
        tap(({ order }) =>
          this.notifications.show(
            'success',
            `Order ${order.orderNumber} cancelled. No refund was initiated.`,
          ),
        ),
      ),
    { dispatch: false },
  );

  readonly notifyCancellationFailure$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(OrdersActions.cancellationFailed),
        tap(({ message }) =>
          this.notifications.show('error', message),
        ),
      ),
    { dispatch: false },
  );

  private sessionChanged$(): Observable<unknown> {
    return this.actions$.pipe(
      ofType(
        AuthActions.restoreSessionRequested,
        AuthActions.sessionRestored,
        AuthActions.loginRequested,
        AuthActions.loginSucceeded,
        AuthActions.registrationRequested,
        AuthActions.registrationSucceeded,
        AuthActions.logoutRequested,
        AuthActions.logoutSucceeded,
      ),
    );
  }
}

function orderErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return 'The local order server is unavailable. Start JSON Server and try again.';
  }

  return 'We could not load this order information. Please try again.';
}

function cancellationErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return 'The local order server is unavailable. Your order was not changed.';
  }

  if (
    error instanceof Error &&
    error.message.includes('no longer be cancelled')
  ) {
    return error.message;
  }

  if (
    error instanceof Error &&
    error.message.includes('could not be found')
  ) {
    return error.message;
  }

  return 'We could not cancel this order. Please try again.';
}
