import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { filter, switchMap, take, map } from 'rxjs';
import { selectIsAuthenticated, selectSessionRestored } from '../../features/auth/state/auth.selectors';

export const authenticatedGuard: CanActivateFn = (_route, state) => {
  const store = inject(Store);
  const router = inject(Router);

  return store.select(selectSessionRestored).pipe(
    filter((restored) => restored),
    take(1),
    switchMap(() => store.select(selectIsAuthenticated).pipe(take(1))),
    map((authenticated) => authenticated || router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })),
  );
};
