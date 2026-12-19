import { describe, expect, it } from 'vitest';
import type { Saga } from '../../../core/interfaces/saga.interface';
import { sagasAdapter, sagasReducer, type SagasState } from './sagas.reducer';
import { selectAllSagas, selectSagaById, selectSagaBySlug } from './sagas.selectors';

describe('saga selectors', () => {
  const sagas = [saga('one-piece', 'One Piece', 2), saga('bleach', 'Bleach', 1)];
  const featureState = sagasAdapter.setAll(sagas, sagasReducer(undefined, { type: '@@init' }));
  const state: { sagas: SagasState } = { sagas: featureState };

  it('selects all sagas in configured order', () => {
    expect(selectAllSagas(state).map((item) => item.id)).toEqual(['bleach', 'one-piece']);
  });

  it('selects sagas by ID and slug', () => {
    expect(selectSagaById('one-piece')(state)?.name).toBe('One Piece');
    expect(selectSagaBySlug('bleach')(state)?.id).toBe('bleach');
    expect(selectSagaBySlug('missing')(state)).toBeNull();
  });
});

function saga(id: string, name: string, order: number): Saga {
  return { id, name, slug: id, description: '', coverImage: null, order };
}
