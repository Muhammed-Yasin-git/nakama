import { describe, expect, it } from 'vitest';
import { productCreatedAt } from './product-created-at';

describe('productCreatedAt', () => {
  it('assigns the current ISO timestamp to a newly created product', () => {
    expect(productCreatedAt(null, new Date('2026-12-22T12:34:56.000Z'))).toBe('2026-12-22T12:34:56.000Z');
  });

  it('preserves the existing creation timestamp during edits', () => {
    expect(productCreatedAt({ createdAt: '2024-03-04T10:00:00.000Z' }, new Date('2026-12-22T12:34:56.000Z'))).toBe('2024-03-04T10:00:00.000Z');
  });

  it('does not fabricate a timestamp when editing a legacy product without one', () => {
    expect(productCreatedAt({ createdAt: undefined }, new Date('2026-12-22T12:34:56.000Z'))).toBeUndefined();
  });
});
