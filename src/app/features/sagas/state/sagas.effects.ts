import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, concat, exhaustMap, filter, map, of } from 'rxjs';
import { concatLatestFrom } from '@ngrx/operators';
import { SagaService } from '../../../core/services/saga.service';
import { SagasActions } from './sagas.actions';
import { selectSagasStatus } from './sagas.selectors';

@Injectable()
export class SagasEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly sagaService = inject(SagaService);

  readonly loadSagas$ = createEffect(() => this.actions$.pipe(
    ofType(SagasActions.loadSagas),
    concatLatestFrom(() => this.store.select(selectSagasStatus)),
    filter(([, status]) => status === 'idle' || status === 'error'),
    exhaustMap(() => concat(
      of(SagasActions.sagasLoadStarted()),
      this.sagaService.getSagas().pipe(
        map((sagas) => SagasActions.sagasLoadSucceeded({ sagas })),
        catchError(() => of(SagasActions.sagasLoadFailed({
          message: 'The saga collection is unavailable right now. Please try again.',
        }))),
      ),
    )),
  ));
}
