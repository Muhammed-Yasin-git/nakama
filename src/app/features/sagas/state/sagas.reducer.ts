import { createEntityAdapter, EntityState } from '@ngrx/entity';
import { createFeature, createReducer, on } from '@ngrx/store';
import type { Saga } from '../../../core/interfaces/saga.interface';
import { SagasActions } from './sagas.actions';

export type SagasLoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

export interface SagasState extends EntityState<Saga> {
  status: SagasLoadStatus;
  error: string | null;
}

export const sagasAdapter = createEntityAdapter<Saga>({
  selectId: (saga: Saga) => saga.id,
  sortComparer: (first, second) => first.order - second.order,
});

const initialState: SagasState = sagasAdapter.getInitialState({
  status: 'idle',
  error: null,
});

export const sagasReducer = createReducer(
  initialState,
  on(SagasActions.sagasLoadStarted, (state) => ({
    ...state,
    status: 'loading' as const,
    error: null,
  })),
  on(SagasActions.sagasLoadSucceeded, (state, { sagas }) =>
    sagasAdapter.setAll(sagas, { ...state, status: 'loaded', error: null }),
  ),
  on(SagasActions.sagasLoadFailed, (state, { message }) => ({
    ...state,
    status: 'error' as const,
    error: message,
  })),
);

export const sagasFeature = createFeature({ name: 'sagas', reducer: sagasReducer });
