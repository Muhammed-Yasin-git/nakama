import { Injectable } from '@angular/core';
import type { ActivatedRouteSnapshot } from '@angular/router';

export interface AdminBreadcrumb {
  label: string;
  url: string;
  current: boolean;
}

/** Builds breadcrumbs from active route metadata, including lazy and nested route segments. */
@Injectable({ providedIn: 'root' })
export class AdminBreadcrumbsService {
  build(root: ActivatedRouteSnapshot): AdminBreadcrumb[] {
    const entries: Omit<AdminBreadcrumb, 'current'>[] = [];
    const segments: string[] = [];
    let route: ActivatedRouteSnapshot | undefined = root;

    while (route) {
      segments.push(...route.url.map((segment) => segment.path).filter(Boolean));
      // Snapshot data inherits parent values; read explicit routeConfig metadata to avoid duplicate crumbs.
      const metadata = route.routeConfig?.data?.['breadcrumb'];
      const label = typeof metadata === 'string'
        ? metadata
        : metadata && typeof metadata === 'object' && 'label' in metadata && typeof metadata.label === 'string'
          ? metadata.label
          : null;
      if (label) entries.push({ label, url: `/${segments.join('/')}` });
      route = route.children.find((child) => child.outlet === 'primary');
    }

    return entries.map((entry, index) => ({ ...entry, current: index === entries.length - 1 }));
  }
}
