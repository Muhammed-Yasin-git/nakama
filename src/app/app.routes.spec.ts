import { describe, expect, it } from 'vitest';
import { authenticatedGuard } from './core/guards/auth.guard';
import { routes } from './app.routes';

describe('orders routes', () => {
  it('protects the orders parent and its detail child route', () => {
    const orders = routes.find((route) => route.path === 'orders');
    expect(orders?.canActivate).toContain(authenticatedGuard);
    expect(orders?.canActivateChild).toContain(authenticatedGuard);
    expect(orders?.children?.map((route) => route.path)).toEqual(['', ':id']);
  });
});
