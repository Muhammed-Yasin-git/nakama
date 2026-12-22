import { describe, expect, it } from 'vitest';
import type { Saga } from '../../../../core/interfaces/saga.interface';
import { productSagaAssociation } from './product-associations';

describe('productSagaAssociation', () => {
  it('derives saga ID and slug from the selected saga and keeps the canonical series', () => {
    const saga = { id: 'saga-12', slug: 'east-blue', name: 'East Blue' } as Saga;
    expect(productSagaAssociation(saga)).toEqual({ sagaId: 'saga-12', sagaSlug: 'east-blue', series: 'One Piece' });
  });
});
