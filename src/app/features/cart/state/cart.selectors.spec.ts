import { describe, expect, it } from 'vitest';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import type { CartItem } from '../../../core/interfaces/cart-item.interface';
import { selectCartDiscountTotal, selectCartItemCount, selectCartSubtotal, selectCartTotal } from './cart.selectors';

describe('cart selectors', () => {
  it('calculates original-price subtotal, discount, and final total', () => {
    const product: MangaProduct = {
      id: 'manga-a', title: 'Volume A', series: 'Series A', volume: 1, edition: 'Paperback',
      price: 450, originalPrice: 500, discountPercent: 10, coverImage: null, description: '',
      stock: 4, rating: 4.5, addedAt: '2026-01-01T00:00:00.000Z', sagaId: 'saga-a', sagaSlug: 'saga-a',
    };
    const items: CartItem[] = [{ product, quantity: 2 }];
    const subtotal = selectCartSubtotal.projector(items);
    const discount = selectCartDiscountTotal.projector(items);
    expect(selectCartItemCount.projector(items)).toBe(2);
    expect(subtotal).toBe(1000);
    expect(discount).toBe(100);
    expect(selectCartTotal.projector(subtotal, discount)).toBe(900);
  });
});
