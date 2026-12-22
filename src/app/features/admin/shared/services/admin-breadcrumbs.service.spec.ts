import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminBreadcrumbsService } from './admin-breadcrumbs.service';

@Component({ standalone: true, template: '' })
class RouteTarget {}

describe('AdminBreadcrumbsService', () => {
  beforeEach(() => TestBed.configureTestingModule({
    providers: [provideRouter([{
      path: 'admin', data: { breadcrumb: 'Workspace' }, children: [
        { path: 'dashboard', data: { breadcrumb: 'Dashboard' }, component: RouteTarget },
        { path: 'products', data: { breadcrumb: 'Products' }, children: [
          { path: '', pathMatch: 'full', component: RouteTarget },
          { path: 'new', data: { breadcrumb: 'Add product' }, component: RouteTarget },
          { path: ':id/edit', data: { breadcrumb: 'Edit product' }, component: RouteTarget },
          { path: 'unlisted', data: { breadcrumb: 'Unlisted' }, component: RouteTarget },
          { path: 'preview/:id', data: { breadcrumb: 'Preview' }, component: RouteTarget },
        ] },
      ],
    }])],
  }));
  afterEach(() => TestBed.resetTestingModule());

  it.each([
    ['/admin/dashboard', ['Workspace', 'Dashboard'], ['/admin', '/admin/dashboard']],
    ['/admin/products', ['Workspace', 'Products'], ['/admin', '/admin/products']],
    ['/admin/products/new', ['Workspace', 'Products', 'Add product'], ['/admin', '/admin/products', '/admin/products/new']],
    ['/admin/products/vol-96/edit', ['Workspace', 'Products', 'Edit product'], ['/admin', '/admin/products', '/admin/products/vol-96/edit']],
    ['/admin/products/unlisted', ['Workspace', 'Products', 'Unlisted'], ['/admin', '/admin/products', '/admin/products/unlisted']],
    ['/admin/products/preview/vol-96', ['Workspace', 'Products', 'Preview'], ['/admin', '/admin/products', '/admin/products/preview/vol-96']],
  ])('builds route-metadata breadcrumbs for %s', async (url, expectedLabels, expectedUrls) => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const breadcrumbs = TestBed.inject(AdminBreadcrumbsService).build(router.routerState.snapshot.root);
    expect(breadcrumbs.map((item) => item.label)).toEqual(expectedLabels);
    expect(breadcrumbs.map((item) => item.url)).toEqual(expectedUrls);
    expect(breadcrumbs.filter((item) => item.current)).toHaveLength(1);
    expect(breadcrumbs.at(-1)?.current).toBe(true);
  });
});
