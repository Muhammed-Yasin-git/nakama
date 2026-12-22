import { createSelector } from '@ngrx/store';
import type { Saga } from '../../../core/interfaces/saga.interface';
import { sagasAdapter, sagasFeature, type SagasState } from './sagas.reducer';

const entitySelectors = sagasAdapter.getSelectors();

/** Read Entity state from the registered root feature key, matching the app store shape. */
export const selectSagasState = (state: { sagas: SagasState }) => state.sagas;
export const selectAllSagas = createSelector(selectSagasState, entitySelectors.selectAll);
export const selectSagaEntities = createSelector(selectSagasState, entitySelectors.selectEntities);
export const selectSagasStatus = sagasFeature.selectStatus;
export const selectSagasError = sagasFeature.selectError;
export const selectSagasLoading = createSelector(
  selectSagasStatus,
  (status) => status === 'idle' || status === 'loading',
);
export const selectSagasHasError = createSelector(selectSagasStatus, (status) => status === 'error');
export const selectSagasLoaded = createSelector(selectSagasStatus, (status) => status === 'loaded');
export const selectSagasResolved = createSelector(
  selectSagasStatus,
  (status) => status === 'loaded' || status === 'error',
);

export const selectSagaById = (sagaId: string) =>
  createSelector(selectSagaEntities, (entities): Saga | null => entities[sagaId] ?? null);

export const selectSagaBySlug = (slug: string) =>
  createSelector(selectAllSagas, (sagas): Saga | null => sagas.find((saga) => saga.slug === slug) ?? null);
