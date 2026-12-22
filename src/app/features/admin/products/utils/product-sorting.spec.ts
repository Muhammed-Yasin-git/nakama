import { describe, expect, it } from 'vitest';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import { sortProducts } from './product-sorting';

describe('sortProducts', () => {
  const values = [
    product('middle', 24, 400, 500, 2, '2025-01-01', '2026-02-01'),
    product('first-volume', 1, 300, 400, 0, '2026-01-01', '2026-01-01'),
    product('last-volume', 105, 500, 600, 8, '2024-01-01', '2026-03-01'),
  ];

  it('sorts newest and oldest by createdAt, not addedAt or volume', () => {
    expect(sortProducts(values, 'newest').map((item) => item.id)).toEqual(['last-volume', 'middle', 'first-volume']);
    expect(sortProducts(values, 'oldest').map((item) => item.id)).toEqual(['first-volume', 'middle', 'last-volume']);
  });

  it('sorts volumes numerically in both directions and keeps equal/invalid values stable', () => {
    const mixed = [
      product('vol-10', 10, 1, 1, 1, '', '2026-01-01'),
      product('invalid', 0, 1, 1, 1, '', '2026-01-01'),
      product('vol-2', 2, 1, 1, 1, '', '2026-01-01'),
      product('vol-10-tie', 10, 1, 1, 1, '', '2026-01-01'),
      product('nan', Number.NaN, 1, 1, 1, '', '2026-01-01'),
    ];
    expect(sortProducts(mixed, 'volume-asc').map((item) => item.id)).toEqual(['vol-2', 'vol-10', 'vol-10-tie', 'invalid', 'nan']);
    expect(sortProducts(mixed, 'volume-desc').map((item) => item.id)).toEqual(['vol-10', 'vol-10-tie', 'vol-2', 'invalid', 'nan']);
  });

  it('puts legacy records first in insertion order for Oldest and last in reverse insertion order for Newest', () => {
    const mixed = [
      product('legacy-b', 1, 1, 1, 1, '2030-01-01'),
      product('dated-old', 1, 1, 1, 1, '2020-01-01', '2025-01-01'),
      product('invalid-date', 1, 1, 1, 1, '', 'not-a-date'),
      product('dated-new', 1, 1, 1, 1, '2010-01-01', '2026-01-01'),
      product('legacy-a', 1, 1, 1, 1, '2040-01-01'),
    ];
    expect(sortProducts(mixed, 'newest').map((item) => item.id)).toEqual(['dated-new', 'dated-old', 'legacy-a', 'invalid-date', 'legacy-b']);
    expect(sortProducts(mixed, 'oldest').map((item) => item.id)).toEqual(['legacy-b', 'invalid-date', 'legacy-a', 'dated-old', 'dated-new']);
  });

  it('keeps the price and stock sorts numeric', () => {
    expect(sortProducts(values, 'original-asc').map((item) => item.id)).toEqual(['first-volume', 'middle', 'last-volume']);
    expect(sortProducts(values, 'original-desc').map((item) => item.id)).toEqual(['last-volume', 'middle', 'first-volume']);
    expect(sortProducts(values, 'discounted-asc').map((item) => item.id)).toEqual(['first-volume', 'middle', 'last-volume']);
    expect(sortProducts(values, 'discounted-desc').map((item) => item.id)).toEqual(['last-volume', 'middle', 'first-volume']);
    expect(sortProducts(values, 'stock-asc').map((item) => item.id)).toEqual(['first-volume', 'middle', 'last-volume']);
    expect(sortProducts(values, 'stock-desc').map((item) => item.id)).toEqual(['last-volume', 'middle', 'first-volume']);
  });

  it('keeps stock alerts ordered by ascending stock with stable ties regardless of the selected sort', () => {
    const alerts = [product('stock-two-a', 1, 1, 1, 2, ''), product('stock-zero', 1, 1, 1, 0, ''), product('stock-two-b', 1, 1, 1, 2, '')];
    expect(sortProducts(alerts, 'volume-desc', true).map((item) => item.id)).toEqual(['stock-zero', 'stock-two-a', 'stock-two-b']);
  });

  it('does not mutate the source array and returns sorted results before page slicing', () => {
    const originalIds = values.map((item) => item.id);
    const secondPage = sortProducts(values, 'volume-asc').slice(1, 3).map((item) => item.id);
    expect(secondPage).toEqual(['middle', 'last-volume']);
    expect(values.map((item) => item.id)).toEqual(originalIds);
  });
});

function product(id: string, volume: number, price: number, originalPrice: number, stock: number, addedAt: string, createdAt?: string): MangaProduct {
  return { id, title: id, series: 'One Piece', volume, edition: 'Paperback', price, originalPrice, discountPercent: 0, coverImage: null, description: '', stock, rating: 0, addedAt, createdAt, sagaId: 'saga', sagaSlug: 'saga' };
}
