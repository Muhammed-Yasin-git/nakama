import { TestBed } from '@angular/core/testing';
import type { Action } from '@ngrx/store';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { firstValueFrom, of, Subject, take, throwError, toArray } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Saga } from '../../../core/interfaces/saga.interface';
import { SagaService } from '../../../core/services/saga.service';
import { SagasActions } from './sagas.actions';
import { SagasEffects } from './sagas.effects';
import { selectSagasStatus } from './sagas.selectors';

describe('SagasEffects', () => {
  let actions$: Subject<Action>;
  let effects: SagasEffects;
  let store: MockStore;
  let service: { getSagas: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    actions$ = new Subject<Action>();
    service = { getSagas: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        SagasEffects,
        provideMockActions(() => actions$),
        provideMockStore({ selectors: [{ selector: selectSagasStatus, value: 'idle' }] }),
        { provide: SagaService, useValue: service },
      ],
    });
    effects = TestBed.inject(SagasEffects);
    store = TestBed.inject(MockStore);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('dispatches started and success actions using SagaService data', async () => {
    const sagas = [saga()];
    service.getSagas.mockReturnValue(of(sagas));
    const result = firstValueFrom(effects.loadSagas$.pipe(take(2), toArray()));
    actions$.next(SagasActions.loadSagas());

    await expect(result).resolves.toEqual([
      SagasActions.sagasLoadStarted(),
      SagasActions.sagasLoadSucceeded({ sagas }),
    ]);
    expect(service.getSagas).toHaveBeenCalledOnce();
  });

  it('converts service errors to a typed failure action', async () => {
    service.getSagas.mockReturnValue(throwError(() => new Error('offline')));
    const result = firstValueFrom(effects.loadSagas$.pipe(take(2), toArray()));
    actions$.next(SagasActions.loadSagas());

    await expect(result).resolves.toEqual([
      SagasActions.sagasLoadStarted(),
      SagasActions.sagasLoadFailed({ message: 'The saga collection is unavailable right now. Please try again.' }),
    ]);
  });

  it('does not repeat the saga request after successful loading', () => {
    store.overrideSelector(selectSagasStatus, 'loaded');
    store.refreshState();
    const subscription = effects.loadSagas$.subscribe();

    actions$.next(SagasActions.loadSagas());

    expect(service.getSagas).not.toHaveBeenCalled();
    subscription.unsubscribe();
  });
});

function saga(): Saga {
  return {
    id: 'one-piece', name: 'One Piece', slug: 'one-piece', description: '',
    coverImage: null, order: 1,
  };
}
