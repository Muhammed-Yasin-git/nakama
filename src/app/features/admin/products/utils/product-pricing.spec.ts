import { describe, expect, it } from 'vitest';
import { calculateDiscountedPrice } from './product-pricing';

describe('calculateDiscountedPrice', () => {
  it('rounds to the nearest whole rupee and returns savings', () => {
    expect(calculateDiscountedPrice(999, 15)).toEqual({ valid: true, sellingPrice: 849, savings: 150 });
  });
  it('supports zero discount', () => {
    expect(calculateDiscountedPrice(499, 0).sellingPrice).toBe(499);
  });
  it.each([-1, 100, Number.NaN, Number.POSITIVE_INFINITY])('rejects discount %s that results in invalid or free pricing', (discount) => {
    expect(calculateDiscountedPrice(500, discount).valid).toBe(false);
  });
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects invalid original price %s', (price) => {
    expect(calculateDiscountedPrice(price, 0).valid).toBe(false);
  });
});
