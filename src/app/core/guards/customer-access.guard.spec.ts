import { TestBed } from '@angular/core/testing';
import { Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../interfaces/user.interface';
import { selectCurrentUser, selectSessionRestored } from '../../features/auth/state/auth.selectors';
import { routes } from '../../app.routes';
import { CATALOGUE_ROUTES } from '../../features/catalogue/catalogue.routes';
import { customerAccessGuard } from './customer-access.guard';

describe('customerAccessGuard', () => {
  const admin: AuthenticatedUser = { id: 'admin-1', username: 'Admin', email: 'admin@example.test', role: 'admin' };
  const customer: AuthenticatedUser = { id: 'customer-1', username: 'Reader', email: 'reader@example.test', role: 'customer' };

  beforeEach(() => TestBed.configureTestingModule({
    providers: [provideRouter([]), provideMockStore({ selectors: [
      { selector: selectSessionRestored, value: true },
      { selector: selectCurrentUser, value: null },
    ] })],
  }));
  afterEach(() => TestBed.resetTestingModule());

  async function decide(url: string): Promise<true | UrlTree> {
    const guardResult = TestBed.runInInjectionContext(() => customerAccessGuard({} as never, { url } as RouterStateSnapshot));
    return await firstValueFrom(guardResult as import('rxjs').Observable<true | UrlTree>);
  }

  it.each(['/','/products','/products/volume-1','/sagas','/sagas/one-piece','/cart','/wishlist','/checkout','/profile','/orders','/orders/order-1'])('redirects an administrator away from customer route %s', async (url) => {
    TestBed.inject(MockStore).overrideSelector(selectCurrentUser, admin);
    const result = await decide(url);
    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/admin');
  });

  it('allows an authenticated customer and an unauthenticated public visitor', async () => {
    const store = TestBed.inject(MockStore);
    expect(await decide('/')).toBe(true);
    store.overrideSelector(selectCurrentUser, customer);
    store.refreshState();
    expect(await decide('/products/volume-1')).toBe(true);
  });

  it('does not decide until session restoration completes', async () => {
    const store = TestBed.inject(MockStore);
    const restored = store.overrideSelector(selectSessionRestored, false);
    store.overrideSelector(selectCurrentUser, admin);
    let resolved = false;
    const result = decide('/products/volume-1').then((value) => { resolved = true; return value; });
    await Promise.resolve();
    expect(resolved).toBe(false);
    restored.setResult(true);
    store.refreshState();
    expect(TestBed.inject(Router).serializeUrl(await result as UrlTree)).toBe('/admin');
  });

  it('applies the customer role gate centrally to catalogue and authenticated customer routes', () => {
    const catalogueRoot = CATALOGUE_ROUTES[0];
    expect(catalogueRoot.canActivate).toContain(customerAccessGuard);
    expect(catalogueRoot.canActivateChild).toContain(customerAccessGuard);
    for (const path of ['cart', 'wishlist', 'checkout', 'orders', 'profile', 'login', 'register']) {
      const route = routes.find((candidate) => candidate.path === path);
      expect(route?.canActivate).toContain(customerAccessGuard);
    }
  });
});
