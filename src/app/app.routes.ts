import { Routes } from '@angular/router';
import { authenticatedGuard } from './core/guards/auth.guard';
import { customerAccessGuard } from './core/guards/customer-access.guard';
import { productsStateProviders } from './features/products/state/products.providers';
import { profileStateProviders } from './features/profile/state/profile.providers';
import { addressesStateProviders } from './features/addresses/state/addresses.providers';
import { checkoutStateProviders } from './features/checkout/state/checkout.providers';
import { ordersStateProviders } from './features/orders/state/orders.providers';

export const routes: Routes = [
  {
    path: '',
    loadChildren: () =>
      import('./features/catalogue/catalogue.routes').then((m) => m.CATALOGUE_ROUTES),
  },
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'cart',
    canActivate: [customerAccessGuard, authenticatedGuard],
    providers: [...productsStateProviders],
    loadComponent: () =>
      import('./features/cart/components/cart-page/cart-page').then((m) => m.CartPage),
  },
  {
    path: 'wishlist',
    canActivate: [customerAccessGuard, authenticatedGuard],
    providers: [...productsStateProviders],
    loadComponent: () =>
      import('./features/wishlist/pages/wishlist-page/wishlist-page').then((m) => m.WishlistPage),
  },
  {
    path: 'checkout',
    canActivate: [customerAccessGuard, authenticatedGuard],
    providers: [...productsStateProviders, ...addressesStateProviders, ...checkoutStateProviders],
    loadComponent: () =>
      import('./features/checkout/pages/checkout-page/checkout-page').then((m) => m.CheckoutPage),
  },
  {
    path: 'orders',
    canActivate: [customerAccessGuard, authenticatedGuard],
    canActivateChild: [customerAccessGuard, authenticatedGuard],
    providers: [...ordersStateProviders],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/orders/pages/orders-page/orders-page').then((m) => m.OrdersPage),
      },
      {
        path: ':id',
        loadComponent: () =>
          import('./features/orders/pages/order-detail-page/order-detail-page').then(
            (m) => m.OrderDetailPage,
          ),
      },
    ],
  },
  {
    path: 'profile',
    canActivate: [customerAccessGuard, authenticatedGuard],
    providers: [...profileStateProviders, ...addressesStateProviders],
    loadComponent: () =>
      import('./features/profile/pages/profile-page/profile-page').then((m) => m.ProfilePage),
  },
  {
    path: 'login',
    canActivate: [customerAccessGuard],
    loadComponent: () => import('./features/auth/components/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [customerAccessGuard],
    loadComponent: () =>
      import('./features/auth/components/register/register').then((m) => m.Register),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./features/not-found/pages/not-found-page/not-found-page').then(
        (m) => m.NotFoundPage,
      ),
  },
];
