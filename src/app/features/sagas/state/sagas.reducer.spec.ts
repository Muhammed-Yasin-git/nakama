import { describe, expect, it } from 'vitest';
import type { Saga } from '../../../core/interfaces/saga.interface';
import { SagasActions } from './sagas.actions';
import { sagasAdapter, sagasReducer } from './sagas.reducer';

describe('sagasReducer', () => {
  it('starts idle with an empty entity collection', () => {
    const state = sagasReducer(undefined, { type: '@@init' });

    expect(state.status).toBe('idle');
    expect(sagasAdapter.getSelectors().selectAll(state)).toEqual([]);
  });

  it('tracks loading, replaces entities on success, and orders sagas by configured order', () => {
    const loading = sagasReducer(undefined, SagasActions.sagasLoadStarted());
    const sagas = [saga('later', 2), saga('first', 1)];
    const loaded = sagasReducer(loading, SagasActions.sagasLoadSucceeded({ sagas }));

    expect(loading.status).toBe('loading');
    expect(loaded.status).toBe('loaded');
    expect(sagasAdapter.getSelectors().selectAll(loaded).map((item) => item.id)).toEqual(['first', 'later']);
  });

  it('stores a load error', () => {
    const failed = sagasReducer(undefined, SagasActions.sagasLoadFailed({ message: 'Unavailable' }));

    expect(failed.status).toBe('error');
    expect(failed.error).toBe('Unavailable');
  });
});

function saga(id: string, order: number): Saga {
  return { id, name: id, slug: id, description: '', coverImage: null, order };
}
