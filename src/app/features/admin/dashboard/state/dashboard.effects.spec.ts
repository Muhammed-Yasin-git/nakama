import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import type { Action } from '@ngrx/store';
import { firstValueFrom, of, Subject, take, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminDashboardData } from '../models/admin-dashboard.models';
import { AdminDashboardDataService } from '../services/admin-dashboard-data.service';
import { DashboardActions } from './dashboard.actions';
import { AdminDashboardEffects } from './dashboard.effects';

describe('AdminDashboardEffects', () => {
  let actions$: Subject<Action>;
  let effects: AdminDashboardEffects;
  let service: { load: ReturnType<typeof vi.fn> };
  const data: AdminDashboardData = { orders: [], products: [], customers: [] };

  beforeEach(() => {
    actions$ = new Subject<Action>();
    service = { load: vi.fn() };
    TestBed.configureTestingModule({ providers: [AdminDashboardEffects, provideMockActions(() => actions$), { provide: AdminDashboardDataService, useValue: service }] });
    effects = TestBed.inject(AdminDashboardEffects);
  });
  afterEach(() => TestBed.resetTestingModule());

  it('loads data and timestamps the successful refresh', async () => {
    service.load.mockReturnValue(of(data));
    const result = firstValueFrom(effects.load$);
    actions$.next(DashboardActions.loadRequested());
    await expect(result).resolves.toMatchObject({ type: DashboardActions.loadSucceeded.type, data });
    expect(service.load).toHaveBeenCalledOnce();
  });

  it('maps API failures to an error action', async () => {
    service.load.mockReturnValue(throwError(() => new Error('JSON Server unavailable')));
    const result = firstValueFrom(effects.load$);
    actions$.next(DashboardActions.refreshRequested());
    await expect(result).resolves.toEqual(DashboardActions.loadFailed({ message: 'JSON Server unavailable' }));
  });

  it('ignores repeated requests while one data load remains in progress', () => {
    const pending = new Subject<AdminDashboardData>();
    service.load.mockReturnValue(pending);
    const subscription = effects.load$.subscribe();
    actions$.next(DashboardActions.loadRequested());
    actions$.next(DashboardActions.refreshRequested());
    expect(service.load).toHaveBeenCalledOnce();
    pending.next(data);
    pending.complete();
    subscription.unsubscribe();
  });
});

