import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { filter, map, switchMap, take } from 'rxjs';
import { selectCurrentUser, selectSessionRestored } from '../../auth/state/auth.selectors';

/** Wait for the shared session restore before deciding whether an admin route can render. */
export const adminGuard: CanActivateFn = (_route, state) => {
  const store = inject(Store);
  const router = inject(Router);
  return store.select(selectSessionRestored).pipe(
    filter(Boolean), take(1),
    switchMap(() => store.select(selectCurrentUser).pipe(take(1))),
    map((user) => user?.role === 'admin' || (user ? router.parseUrl('/') : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }))),
  );
};
