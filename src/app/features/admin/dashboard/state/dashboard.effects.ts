import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, of } from 'rxjs';
import { AdminDashboardDataService } from '../services/admin-dashboard-data.service';
import { DashboardActions } from './dashboard.actions';

@Injectable()
export class AdminDashboardEffects {
  private readonly actions$ = inject(Actions);
  private readonly dataService = inject(AdminDashboardDataService);

  /** One parallel source load per request; exhaustMap ignores duplicate refresh clicks in flight. */
  readonly load$ = createEffect(() => this.actions$.pipe(
    ofType(DashboardActions.loadRequested, DashboardActions.refreshRequested),
    exhaustMap(() => this.dataService.load().pipe(
      map((data) => DashboardActions.loadSucceeded({ data, refreshedAt: new Date().toISOString() })),
      catchError((error: unknown) => of(DashboardActions.loadFailed({ message: error instanceof Error ? error.message : 'Dashboard data could not be loaded.' }))),
    )),
  ));
}

