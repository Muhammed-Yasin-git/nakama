import { describe, expect, it } from 'vitest';
import { ADMIN_ROUTES } from './admin.routes';
import { adminGuard } from './guards/admin.guard';

describe('ADMIN_ROUTES', () => {
  it('protects a persistent parent layout and redirects the base route to dashboard', () => {
    const parent = ADMIN_ROUTES[0];
    expect(parent.data?.['breadcrumb']).toBe('Workspace');
    expect(parent.canActivate).toContain(adminGuard);
    expect(parent.canActivateChild).toContain(adminGuard);
    expect(parent.loadComponent).toBeTypeOf('function');
    expect(parent.children?.find((route) => route.path === '')).toMatchObject({ pathMatch: 'full', redirectTo: 'dashboard' });
    expect(parent.children?.find((route) => route.path === 'dashboard')?.loadComponent).toBeTypeOf('function');
    const products = parent.children?.find((route) => route.path === 'products');
    expect(products?.providers?.length).toBeGreaterThan(0);
    expect(products?.children?.map((route) => route.path)).toEqual(['', 'unlisted', 'new', 'preview/:id', ':id/edit']);
    expect(products?.data?.['breadcrumb']).toBe('Products');
    expect(products?.children?.find((route) => route.path === 'unlisted')?.data).toEqual({ unlisted: true, breadcrumb: 'Unlisted' });
    expect(products?.children?.map((route) => route.data?.['breadcrumb'])).toEqual([undefined, 'Unlisted', 'Add product', 'Preview', 'Edit product']);
  });
});
