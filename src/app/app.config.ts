
import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';

import { provideHttpClient } from '@angular/common/http';
import { provideEffects } from '@ngrx/effects';

import {
  provideState,
  provideStore,
  Store,
} from '@ngrx/store';

import { provideStoreDevtools } from '@ngrx/store-devtools';

import {
  provideRouter,
  withInMemoryScrolling,
} from '@angular/router';

import { routes } from './app.routes';

import { AuthActions } from './features/auth/state/auth.actions';
import { AuthEffects } from './features/auth/state/auth.effects';
import { authFeature } from './features/auth/state/auth.reducer';

import { cartStateProviders } from './features/cart/state/cart.providers';
import { wishlistStateProviders } from './features/wishlist/state/wishlist.providers';

import { checkoutFeature } from './features/checkout/state/checkout.reducer';
import { CheckoutEffects } from './features/checkout/state/checkout.effects';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),

    provideRouter(
      routes,
      withInMemoryScrolling({
        scrollPositionRestoration: 'top',
        anchorScrolling: 'enabled',
      }),
    ),

    provideHttpClient(),

    // NgRx Store
    provideStore(),

    // Root effects
    provideEffects(),

    // Root state registration
    provideState(authFeature),
    provideState(checkoutFeature),

    // Authentication and checkout effects
    provideEffects(AuthEffects, CheckoutEffects),

    // Feature state providers
    ...cartStateProviders,
    ...wishlistStateProviders,

    // Redux DevTools
    provideStoreDevtools({
      maxAge: 50,
      logOnly: !isDevMode(),
      autoPause: false,
    }),

    // Restore authentication session
    provideAppInitializer(() =>
      inject(Store).dispatch(AuthActions.restoreSessionRequested()),
    ),
  ],
};
