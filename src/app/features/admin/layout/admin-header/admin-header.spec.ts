import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Actions } from '@ngrx/effects';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import type { Action } from '@ngrx/store';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../../../../core/interfaces/user.interface';
import { AuthActions } from '../../../auth/state/auth.actions';
import { initialAuthState } from '../../../auth/state/auth.reducer';
import { AdminHeader } from './admin-header';

@Component({ standalone: true, template: '' })
class HeaderRouteTarget {}

describe('AdminHeader', () => {
  const user: AuthenticatedUser = { id: 'admin-1', username: 'Nakama Admin Demo', email: 'nakamaadmin@gmail.com', role: 'admin' };
  let effectActions: Subject<Action>;

  beforeEach(() => {
    effectActions = new Subject<Action>();
    TestBed.configureTestingModule({
      imports: [AdminHeader],
      providers: [
        provideRouter([
          { path: 'admin', data: { breadcrumb: 'Workspace' }, children: [
            { path: 'products', data: { breadcrumb: 'Products' }, children: [
              { path: 'new', data: { breadcrumb: 'Add product' }, component: HeaderRouteTarget },
              { path: ':id/edit', data: { breadcrumb: 'Edit product' }, component: HeaderRouteTarget },
            ] },
          ] },
          { path: '', component: HeaderRouteTarget },
        ]),
        provideMockStore({ initialState: { auth: { ...initialAuthState, currentUser: user, sessionRestored: true } } }),
        { provide: Actions, useValue: effectActions.asObservable() },
      ],
    });
  });
  afterEach(() => TestBed.resetTestingModule());

  it('shows the authenticated administrator name and initials without credentials', () => {
    const fixture = TestBed.createComponent(AdminHeader);
    fixture.detectChanges();
    expect(fixture.componentInstance.displayName()).toBe('Nakama Admin Demo');
    expect(fixture.componentInstance.initials()).toBe('NA');
    fixture.componentInstance.toggleProfileMenu();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('nakamaadmin@gmail.com');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('passwordHash');
  });

  it('waits for logout completion before returning to the public homepage', async () => {
    const fixture = TestBed.createComponent(AdminHeader);
    const store = TestBed.inject(MockStore);
    const dispatch = vi.spyOn(store, 'dispatch');
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl');
    fixture.detectChanges();
    fixture.componentInstance.toggleProfileMenu();
    expect(fixture.componentInstance.profileMenuOpen()).toBe(true);
    fixture.componentInstance.logout();
    expect(fixture.componentInstance.profileMenuOpen()).toBe(false);
    expect(dispatch).toHaveBeenCalledWith(AuthActions.logoutRequested());
    expect(navigate).not.toHaveBeenCalled();
    effectActions.next(AuthActions.logoutSucceeded());
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/'));
  });

  it('updates breadcrumbs on direct and subsequent route navigation', async () => {
    const fixture = TestBed.createComponent(AdminHeader);
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    await router.navigateByUrl('/admin/products/new');
    expect(fixture.componentInstance.breadcrumbs().map((item) => item.label)).toEqual(['Workspace', 'Products', 'Add product']);
    await router.navigateByUrl('/admin/products/vol-96/edit');
    expect(fixture.componentInstance.pageTitle()).toBe('Edit product');
    expect(fixture.componentInstance.breadcrumbs().at(1)?.url).toBe('/admin/products');
  });
});
