
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import {
  catchError,
  defer,
  finalize,
  from,
  map,
  Observable,
  of,
} from 'rxjs';

import { AuthService } from './auth.service';
import { CheckoutActions } from '../../features/checkout/state/checkout.actions';

export interface CheckoutStartResult {
  status: 'navigated' | 'unavailable';
  message: string;
}

/** Starts a transient Buy Now checkout without reading or changing global Cart state. */
@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly store = inject(Store);

  private starting = false;

  beginCheckout(
    productId: string,
    quantity: number,
  ): Observable<CheckoutStartResult> {
    return defer(() => {
      if (!this.auth.isAuthenticated()) {
        console.warn('[Checkout Service] User is not authenticated');

        return of(
          unavailable('Sign in to continue to checkout.'),
        );
      }

      if (this.starting) {
        console.warn('[Checkout Service] Checkout is already opening');

        return of(
          unavailable('Checkout is already opening.'),
        );
      }

      if (
        !productId ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 5
      ) {
        console.warn('[Checkout Service] Invalid purchase details', {
          productId,
          quantity,
        });

        return of(
          unavailable('Choose between 1 and 5 units before checkout.'),
        );
      }

      this.starting = true;

      console.log('[Checkout Service] Starting direct purchase', {
        productId,
        quantity,
        currentUrl: this.router.url,
      });

      this.store.dispatch(
        CheckoutActions.directPurchaseStarted({
          productId,
          quantity,
        }),
      );

      console.log('[Checkout Service] Navigating to checkout', {
        productId,
        quantity,
        currentUrl: this.router.url,
      });

      return from(
        this.router.navigateByUrl('/checkout'),
      ).pipe(
        map((navigated) => {
          console.log('[Checkout Service] Navigation result', {
            navigated,
            currentUrl: this.router.url,
          });

          if (navigated) {
            return {
              status: 'navigated' as const,
              message: 'Opening direct checkout.',
            };
          }

          this.store.dispatch(
            CheckoutActions.checkoutLeft(),
          );

          return unavailable(
            'Checkout could not be opened. Your cart has not been changed.',
          );
        }),

        catchError((error) => {
          console.error(
            '[Checkout Service] Navigation failed',
            error,
          );

          this.store.dispatch(
            CheckoutActions.checkoutLeft(),
          );

          return of(
            unavailable(
              'Checkout could not be opened. Your cart has not been changed.',
            ),
          );
        }),

        finalize(() => {
          this.starting = false;
        }),
      );
    });
  }
}

function unavailable(message: string): CheckoutStartResult {
  return {
    status: 'unavailable',
    message,
  };
}
