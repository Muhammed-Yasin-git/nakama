import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, type ActivatedRouteSnapshot, type RouterStateSnapshot, type UrlTree } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { firstValueFrom, type Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../../../core/interfaces/user.interface';
import { initialAuthState } from '../../auth/state/auth.reducer';
import { adminGuard } from './admin.guard';

describe('adminGuard', () => {
  let store: MockStore;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideMockStore({ initialState: { auth: initialAuthState } })],
    });
    store = TestBed.inject(MockStore);
    router = TestBed.inject(Router);
  });
  afterEach(() => TestBed.resetTestingModule());

  it('allows only a restored administrator', async () => {
    store.setState({ auth: { ...initialAuthState, sessionRestored: true, currentUser: { id: 'admin', username: 'Admin', email: 'admin@example.test', role: 'admin' } } });
    const result = await guardResult('/admin/dashboard');
    expect(result).toBe(true);
  });

  it.each(['customer', null, undefined, 'unknown'])('redirects a non-admin role %s home', async (role) => {
    // Server roles outside the declared union are normalized to customer; exercise the guard defensively too.
    const currentUser = { id: 'user', username: 'Reader', email: 'reader@example.test', role: role as AuthenticatedUser['role'] };
    store.setState({ auth: { ...initialAuthState, sessionRestored: true, currentUser } });
    const result = await guardResult('/admin/dashboard');
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });

  it('waits until session restoration before redirecting an unauthenticated visitor', async () => {
    store.setState({ auth: { ...initialAuthState, sessionRestored: false, currentUser: null } });
    const pending = guardResult('/admin/dashboard');
    store.setState({ auth: { ...initialAuthState, sessionRestored: true, currentUser: null } });
    const result = await pending;
    expect(router.serializeUrl(result as UrlTree)).toContain('/login?returnUrl=%2Fadmin%2Fdashboard');
  });

  function guardResult(url: string): Promise<boolean | UrlTree> {
    const result = TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
    return firstValueFrom(result as Observable<boolean | UrlTree>);
  }
});
