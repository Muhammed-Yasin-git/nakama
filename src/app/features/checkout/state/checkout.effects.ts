
import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { concatLatestFrom } from '@ngrx/operators';

import {
  catchError,
  concat,
  concatMap,
  exhaustMap,
  filter,
  from,
  map,
  Observable,
  of,
  switchMap,
  tap,
  toArray,
} from 'rxjs';

import { CHECKOUT_CONFIG } from '../../../core/config/checkout.config';

import type { Address } from '../../../core/interfaces/address.interface';
import type { CartItem } from '../../../core/interfaces/cart-item.interface';
import type {
  CheckoutMode,
  DirectPurchaseIntent,
} from '../../../core/interfaces/checkout.interface';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import type { AuthenticatedUser } from '../../../core/interfaces/user.interface';
import type { CreateOrderRequest } from '../../../core/interfaces/order.interface';

import { DemoPaymentService } from '../../../core/services/demo-payment.service';
import { OrderService } from '../../../core/services/order.service';
import { ProductService } from '../../../core/services/product.service';

import { CartActions } from '../../cart/state/cart.actions';
import { selectAllCartItems } from '../../cart/state/cart.selectors';

import { AuthActions } from '../../auth/state/auth.actions';
import { selectCurrentUser } from '../../auth/state/auth.selectors';

import { selectAllAddresses } from '../../addresses/state/addresses.selectors';

import { createOrderRequest } from '../checkout-order.factory';
import { CheckoutActions } from './checkout.actions';
import {
  selectCheckoutMode,
  selectDirectPurchase,
} from './checkout.selectors';

import { ProductsActions } from '../../products/state/products.actions';
import { selectProductEntities } from '../../products/state/products.selectors';
import { NotificationService } from '../../../shared/notifications/notification.service';

const DIRECT_PURCHASE_STORAGE_KEY = 'nakama_direct_purchase';

@Injectable()
export class CheckoutEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly productService = inject(ProductService);
  private readonly orderService = inject(OrderService);
  private readonly demoPayment = inject(DemoPaymentService);
  private readonly notifications = inject(NotificationService);

  // --------------------------------------------------
  // Persist Buy Now selection
  // --------------------------------------------------

  readonly persistDirectPurchase$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(CheckoutActions.directPurchaseStarted),
        tap(({ productId, quantity }) => {
          this.saveDirectPurchase({ productId, quantity });
        }),
      ),
    { dispatch: false },
  );

  // --------------------------------------------------
  // Restore Buy Now selection after refresh
  // --------------------------------------------------

  readonly restoreCheckout$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CheckoutActions.checkoutRestorationRequested),
      map(() => {
        const intent = this.readDirectPurchase();

        return CheckoutActions.directPurchaseRestored({
          intent,
        });
      }),
    ),
  );

  // --------------------------------------------------
  // Clear persisted selection when checkout is abandoned
  // or a different checkout flow begins
  // --------------------------------------------------

  readonly clearDirectPurchase$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(
          CheckoutActions.cartCheckoutStarted,
          CheckoutActions.checkoutLeft,
          CheckoutActions.stateCleared,
          AuthActions.logoutRequested,
          AuthActions.logoutSucceeded,
        ),
        tap(() => this.clearSavedDirectPurchase()),
      ),
    { dispatch: false },
  );

  // --------------------------------------------------
  // Clear persisted selection after successful order
  // --------------------------------------------------

  readonly clearDirectPurchaseAfterOrder$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(CheckoutActions.orderCreated),
        tap(() => this.clearSavedDirectPurchase()),
      ),
    { dispatch: false },
  );

  // --------------------------------------------------
  // Purchase
  // --------------------------------------------------

  readonly purchase$ = createEffect(() =>
    this.actions$.pipe(
      ofType(
        CheckoutActions.codOrderRequested,
        CheckoutActions.upiSimulationRequested,
      ),
      concatLatestFrom(() => [
        this.store.select(selectCurrentUser),
        this.store.select(selectAllCartItems),
        this.store.select(selectAllAddresses),
        this.store.select(selectCheckoutMode),
        this.store.select(selectDirectPurchase),
        this.store.select(selectProductEntities),
      ]),
      exhaustMap(
        ([action, user, items, addresses, mode, directPurchase, productEntities]) =>
          this.handlePurchase(
            action,
            user,
            items,
            addresses,
            mode,
            directPurchase,
            productEntities,
          ),
      ),
    ),
  );

  // --------------------------------------------------
  // Clear cart only after cart checkout
  // --------------------------------------------------

  readonly clearCartAfterOrder$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CheckoutActions.orderCreated),
      concatLatestFrom(() =>
        this.store.select(selectCheckoutMode),
      ),
      filter(([, mode]) => mode === 'cart'),
      map(() => CartActions.cartCleared()),
    ),
  );

  // --------------------------------------------------
  // Notifications
  // --------------------------------------------------

  readonly notifyCheckoutOutcome$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(
          CheckoutActions.paymentSimulationFailed,
          CheckoutActions.orderCreationFailed,
        ),
        tap(({ message }) =>
          this.notifications.show('error', message),
        ),
      ),
    { dispatch: false },
  );

  readonly notifyOrderCreated$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(CheckoutActions.orderCreated),
        tap(({ order }) =>
          this.notifications.show(
            'success',
            `Order ${order.orderNumber} placed successfully.`,
          ),
        ),
      ),
    { dispatch: false },
  );

  // --------------------------------------------------
  // Session storage helpers
  // --------------------------------------------------

  private saveDirectPurchase(intent: DirectPurchaseIntent): void {
    try {
      if (typeof sessionStorage === 'undefined') return;

      sessionStorage.setItem(
        DIRECT_PURCHASE_STORAGE_KEY,
        JSON.stringify(intent),
      );
    } catch (error) {
      console.error(
        '[Checkout] Could not save direct purchase',
        error,
      );
    }
  }

  private readDirectPurchase(): DirectPurchaseIntent | null {
    try {
      if (typeof sessionStorage === 'undefined') return null;

      const saved = sessionStorage.getItem(
        DIRECT_PURCHASE_STORAGE_KEY,
      );

      if (!saved) return null;

      const parsed: unknown = JSON.parse(saved);

      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        !('productId' in parsed) ||
        !('quantity' in parsed)
      ) {
        this.clearSavedDirectPurchase();
        return null;
      }

      const intent = parsed as DirectPurchaseIntent;

      if (
        typeof intent.productId !== 'string' ||
        !intent.productId.trim() ||
        !Number.isInteger(intent.quantity) ||
        intent.quantity < 1 ||
        intent.quantity > 5
      ) {
        this.clearSavedDirectPurchase();
        return null;
      }

      return intent;
    } catch (error) {
      console.error(
        '[Checkout] Could not restore direct purchase',
        error,
      );

      this.clearSavedDirectPurchase();
      return null;
    }
  }

  private clearSavedDirectPurchase(): void {
    try {
      if (typeof sessionStorage === 'undefined') return;

      sessionStorage.removeItem(DIRECT_PURCHASE_STORAGE_KEY);
    } catch (error) {
      console.error(
        '[Checkout] Could not clear saved direct purchase',
        error,
      );
    }
  }

  // --------------------------------------------------
  // Purchase processing
  // --------------------------------------------------

  private handlePurchase(
    action:
      | ReturnType<typeof CheckoutActions.codOrderRequested>
      | ReturnType<typeof CheckoutActions.upiSimulationRequested>,
    user: AuthenticatedUser | null,
    items: CartItem[],
    addresses: Address[],
    mode: CheckoutMode,
    directPurchase: DirectPurchaseIntent | null,
    productEntities: Record<string, MangaProduct | undefined>,
  ) {
    if (!user) {
      return of(
        CheckoutActions.orderCreationFailed({
          message: 'Sign in again before placing your order.',
        }),
      );
    }

    const checkoutLines =
      mode === 'direct'
        ? directPurchase
          ? [
              {
                productId: directPurchase.productId,
                quantity: directPurchase.quantity,
                expectedUnitPrice: productEntities[directPurchase.productId]?.price,
                productTitle: productEntities[directPurchase.productId]?.title,
              },
            ]
          : []
        : items.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
            expectedUnitPrice: productEntities[item.product.id]?.price ?? item.product.price,
            productTitle: productEntities[item.product.id]?.title ?? item.product.title,
          }));

    if (!checkoutLines.length) {
      return of(
        CheckoutActions.orderCreationFailed({
          message:
            mode === 'direct'
              ? 'This direct-purchase session has expired. Start Buy Now again.'
              : 'Your cart is empty. Return to shopping to add manga.',
        }),
      );
    }

    const addressId = action.addressId;

    if (
      !addresses.some(
        (address) =>
          address.id === addressId &&
          address.userId === user.id,
      )
    ) {
      return of(
        CheckoutActions.orderCreationFailed({
          message: 'Select a valid saved delivery address.',
        }),
      );
    }

    // The live catalogue check happens before even the demo UPI outcome is simulated.
    return this.productService.getMangaProducts().pipe(
      switchMap((catalogue) => {
        const method = action.type === CheckoutActions.codOrderRequested.type ? 'cod' as const : 'upi' as const;
        const result = createOrderRequest(user.id, addressId, checkoutLines, addresses, catalogue, method, CHECKOUT_CONFIG.deliveryChargeInr);
        if (!result.valid) {
          if (result.priceChanges?.length) {
            return concat(
              of(ProductsActions.productsLoadSucceeded({ products: catalogue })),
              of(CheckoutActions.priceReviewRequired({ message: result.message })),
            );
          }
          return of(CheckoutActions.orderCreationFailed({ message: result.message }));
        }

        if (action.type === CheckoutActions.codOrderRequested.type) {
          return this.createValidatedOrder(user, result.request, catalogue);
        }

        return concat(
          of(CheckoutActions.paymentSimulationStarted()),
          this.demoPayment.simulate(action.outcome).pipe(
            switchMap((paymentStatus) => paymentStatus === 'simulated_failure'
              ? of(CheckoutActions.paymentSimulationFailed({ message: 'The demo payment simulation failed. Your cart is unchanged; you can try again.' }))
              : concat(of(CheckoutActions.orderCreationStarted()), this.createValidatedOrder(user, result.request, catalogue))),
            catchError(() => of(CheckoutActions.paymentSimulationFailed({ message: 'The demo payment could not be completed. Your cart is unchanged; please retry.' }))),
          ),
        );
      }),
      catchError((error: unknown) => of(CheckoutActions.orderCreationFailed({ message: checkoutErrorMessage(error) }))),
    );
  }

  private createValidatedOrder(
    user: AuthenticatedUser,
    request: CreateOrderRequest,
    catalogue: MangaProduct[],
  ) {
    return this.orderService.prepareOrderIdentity().pipe(
      switchMap((identity) => {
        const updatedProducts: MangaProduct[] = [];

        return from(request.items).pipe(
              concatMap((item) => {
                const product = catalogue.find(
                  (candidate) =>
                    candidate.id === item.productId,
                );

                if (!product) {
                  throw new Error(
                    `Product ${item.productId} could not be found.`,
                  );
                }

                const remainingStock =
                  product.stock - item.quantity;

                return this.productService
                  .updateProductStock(
                    product.id,
                    remainingStock,
                  )
                  .pipe(
                    tap((updatedProduct) =>
                      updatedProducts.push(updatedProduct),
                    ),
                  );
              }),

              toArray(),

              switchMap(() =>
                this.orderService.submitOrder(
                  request,
                  identity,
                ),
              ),

              switchMap((order) =>
                concat(
                  of(CheckoutActions.orderCreated({ order })),
                  ...updatedProducts.map((product) =>
                    of(
                      ProductsActions.productStockUpdated({
                        productId: product.id,
                        stock: product.stock,
                      }),
                    ),
                  ),
                ),
              ),

              catchError((error: unknown) =>
                this.rollbackStock(
                  updatedProducts,
                  catalogue,
                ).pipe(
                  map((rollbackSucceeded) =>
                    CheckoutActions.orderCreationFailed({
                      message: rollbackSucceeded
                        ? checkoutErrorMessage(error)
                        : 'The order could not be completed and stock restoration was incomplete. Please check your product inventory before retrying.',
                    }),
                  ),
                ),
          ),
        );
      }),
      catchError((error: unknown) =>
        of(
          CheckoutActions.orderCreationFailed({
            message: checkoutErrorMessage(error),
          }),
        ),
      ),
    );
  }

  private rollbackStock(
    updatedProducts: MangaProduct[],
    catalogue: MangaProduct[],
  ): Observable<boolean> {
    if (!updatedProducts.length) {
      return of(true);
    }

    return from(updatedProducts).pipe(
      concatMap((updatedProduct) => {
        const originalProduct = catalogue.find(
          (product) => product.id === updatedProduct.id,
        );

        if (!originalProduct) {
          return of(false);
        }

        return this.productService
          .updateProductStock(
            updatedProduct.id,
            originalProduct.stock,
          )
          .pipe(
            map(() => true),
            catchError(() => of(false)),
          );
      }),
      toArray(),
      map((results) => results.every(Boolean)),
    );
  }
}

function checkoutErrorMessage(error: unknown): string {
  if (
    error instanceof HttpErrorResponse &&
    error.status === 0
  ) {
    return 'The local checkout server is unavailable. Your cart has been kept.';
  }

  if (
    error instanceof HttpErrorResponse &&
    error.status === 404
  ) {
    return 'The order service is unavailable. Your cart has been kept.';
  }

  return 'We could not place your order. Your cart has been kept; please try again.';
}
