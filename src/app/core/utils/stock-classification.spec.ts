import { describe, expect, it } from 'vitest';
import { classifyStock, LOW_STOCK_THRESHOLD } from './stock-classification';

describe('shared stock classification', () => {
  it('uses zero as out of stock, one through five as low stock, and greater than five as healthy', () => {
    expect(LOW_STOCK_THRESHOLD).toBe(5);
    expect(classifyStock(0)).toBe('out-of-stock');
    expect(classifyStock(1)).toBe('low-stock');
    expect(classifyStock(5)).toBe('low-stock');
    expect(classifyStock(6)).toBe('in-stock');
  });
  it('treats invalid and negative values as out of stock defensively', () => {
    expect(classifyStock(-1)).toBe('out-of-stock');
    expect(classifyStock(Number.NaN)).toBe('out-of-stock');
  });
});
