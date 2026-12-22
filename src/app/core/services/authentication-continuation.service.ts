
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { take } from 'rxjs';

import { AuthService } from './auth.service';
import { CheckoutService } from './checkout.service';

import { CheckoutActions } from '../../features/checkout/state/checkout.actions';
import { CartActions } from '../../features/cart/state/cart.actions';
import { selectProductById } from '../../features/products/state/products.selectors';

import { NotificationService } from '../../shared/notifications/notification.service';
import type { UserRole } from '../interfaces/user.interface';

@Injectable({ providedIn: 'root' })
export class AuthenticationContinuationService {
  private readonly authService = inject(AuthService);
  private readonly checkoutService = inject(CheckoutService);
  private readonly router = inject(Router);
  private readonly store = inject(Store);
  private readonly notifications = inject(NotificationService);

  continue(returnUrl: string | null, role: UserRole = 'customer'): void {
    if (role === 'admin') {
      this.authService.clearPendingAuthIntent();
      void this.router.navigateByUrl('/admin/dashboard');
      return;
    }
    const intent = this.authService.pendingAuthIntent();
    const target = safeReturnUrl(returnUrl) ?? '/';

    console.log('[Auth Continuation] Continuing after authentication', {
      intent,
      returnUrl,
      target,
      currentUrl: this.router.url,
    });

    // Handle Add to Cart after successful authentication.
    if (intent?.action === 'add-to-cart') {
      this.authService.clearPendingAuthIntent();

      console.log('[Auth Continuation] Handling add-to-cart intent', {
        productId: intent.productId,
        target,
      });

      this.store
        .select(selectProductById(intent.productId))
        .pipe(take(1))
        .subscribe((product) => {
          if (product) {
            this.store.dispatch(
              CartActions.addProductRequested({ product }),
            );
          } else {
            this.notifications.show(
              'error',
              'Unable to find this product. Please try again.',
            );
          }

          console.log('[Auth Continuation] Navigating after add-to-cart', {
            target,
          });

          void this.router.navigateByUrl(target);
        });

      return;
    }

    // Handle Buy Now after successful authentication.
    if (intent?.action === 'buy-now') {
      this.authService.clearPendingAuthIntent();

      console.log('[Auth Continuation] Handling buy-now intent', {
        productId: intent.productId,
        quantity: intent.quantity ?? 1,
      });

      this.checkoutService
        .beginCheckout(
          intent.productId,
          intent.quantity ?? 1,
        )
        .subscribe((result) => {
          console.log('[Auth Continuation] Buy-now result', result);

          if (result.status === 'unavailable') {
            this.notifications.show('error', result.message);
          }
        });

      return;
    }

    // Handle an existing cart item.
    if (intent?.action === 'go-to-cart') {
      this.authService.clearPendingAuthIntent();

      console.log('[Auth Continuation] Navigating to cart');

      void this.router.navigateByUrl('/cart');
      return;
    }

    // Handle normal protected-route authentication.
    if (target === '/checkout') {
      console.warn(
        '[Auth Continuation] Starting CART checkout',
        {
          target,
          intent,
          currentUrl: this.router.url,
        },
      );

      this.store.dispatch(
        CheckoutActions.cartCheckoutStarted(),
      );
    }

    console.log('[Auth Continuation] Navigating to target', {
      target,
      currentUrl: this.router.url,
    });

    void this.router.navigateByUrl(target);
  }
}

function safeReturnUrl(value: string | null): string | null {
  return value &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\')
    ? value
    : null;
}
