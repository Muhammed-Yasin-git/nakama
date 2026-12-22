import { Routes } from '@angular/router';
import { customerAccessGuard } from '../../core/guards/customer-access.guard';
import { productsStateProviders } from '../products/state/products.providers';
import { sagasStateProviders } from '../sagas/state/sagas.providers';

export const CATALOGUE_ROUTES: Routes = [
  {
    path: '',
    canActivate: [customerAccessGuard],
    canActivateChild: [customerAccessGuard],
    providers: [...productsStateProviders, ...sagasStateProviders],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('../home/components/home/home').then((m) => m.Home),
      },
      {
        path: 'products',
        children: [
          {
            path: '',
            pathMatch: 'full',
            title: 'All Mangas | NAKAMA',
            loadComponent: () =>
              import('../home/pages/products-catalogue-page/products-catalogue-page').then(
                (m) => m.ProductsCataloguePage,
              ),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('../products/pages/product-details-page/product-details-page').then(
                (m) => m.ProductDetailsPage,
              ),
          },
        ],
      },
      {
        path: 'sagas',
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('../sagas/pages/saga-catalogue-page/saga-catalogue-page').then(
                (m) => m.SagaCataloguePage,
              ),
          },
          {
            path: ':slug',
            loadComponent: () =>
              import('../sagas/pages/saga-collection-page/saga-collection-page').then(
                (m) => m.SagaCollectionPage,
              ),
          },
        ],
      },
    ],
  },
];
