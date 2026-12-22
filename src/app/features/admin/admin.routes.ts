import { Routes } from '@angular/router';
import { adminGuard } from './guards/admin.guard';
import { adminDashboardStateProviders } from './dashboard/state/dashboard.providers';
import { productsStateProviders } from '../products/state/products.providers';
import { sagasStateProviders } from '../sagas/state/sagas.providers';

/** Keep admin navigation inside a persistent guarded workspace shell. */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    data: { breadcrumb: 'Workspace' },
    canActivate: [adminGuard],
    canActivateChild: [adminGuard],
    loadComponent: () => import('./layout/admin-layout/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        data: { breadcrumb: 'Dashboard' },
        providers: adminDashboardStateProviders,
        loadComponent: () => import('./dashboard/admin-dashboard').then((m) => m.AdminDashboard),
      },
      {
        path: 'products',
        data: { breadcrumb: 'Products' },
        providers: [...productsStateProviders, ...sagasStateProviders],
        children: [
          { path: '', pathMatch: 'full', title: 'Products | NAKAMA Admin', loadComponent: () => import('./products/admin-products-page').then((m) => m.AdminProductsPage) },
          { path: 'unlisted', title: 'Unlisted products | NAKAMA Admin', data: { unlisted: true, breadcrumb: 'Unlisted' }, loadComponent: () => import('./products/admin-products-page').then((m) => m.AdminProductsPage) },
          { path: 'new', title: 'Add product | NAKAMA Admin', data: { breadcrumb: 'Add product' }, loadComponent: () => import('./products/admin-product-editor-page').then((m) => m.AdminProductEditorPage) },
          { path: 'preview/:id', title: 'Product preview | NAKAMA Admin', data: { breadcrumb: 'Preview' }, loadComponent: () => import('./products/admin-product-preview-page').then((m) => m.AdminProductPreviewPage) },
          { path: ':id/edit', title: 'Edit product | NAKAMA Admin', data: { breadcrumb: 'Edit product' }, loadComponent: () => import('./products/admin-product-editor-page').then((m) => m.AdminProductEditorPage) },
        ],
      },
    ],
  },
];
