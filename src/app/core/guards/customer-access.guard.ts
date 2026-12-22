import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { filter, map, switchMap, take } from 'rxjs';
import { selectCurrentUser, selectSessionRestored } from '../../features/auth/state/auth.selectors';

/** Keeps an admin session out of customer routes while allowing anonymous catalogue browsing. */
export const customerAccessGuard: CanActivateFn & CanActivateChildFn = () => {
  const store = inject(Store);
  const router = inject(Router);

  return store.select(selectSessionRestored).pipe(
    filter(Boolean),
    take(1),
    switchMap(() => store.select(selectCurrentUser).pipe(take(1))),
    map((user) => user?.role === 'admin' ? router.parseUrl('/admin') : true),
  );
};
