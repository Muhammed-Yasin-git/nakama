import type { Saga } from '../../../../core/interfaces/saga.interface';

/** Saga identity comes from the selected catalogue row; the project series remains canonical. */
export function productSagaAssociation(saga: Saga): { sagaId: string; sagaSlug: string; series: 'One Piece' } {
  return { sagaId: saga.id, sagaSlug: saga.slug, series: 'One Piece' };
}
