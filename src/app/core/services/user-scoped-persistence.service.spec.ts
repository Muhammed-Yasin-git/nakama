import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CartItem } from '../interfaces/cart-item.interface';
import type { MangaProduct } from '../interfaces/manga-product.interface';
import { UserScopedPersistenceService } from './user-scoped-persistence.service';

describe('UserScopedPersistenceService', () => {
  let service: UserScopedPersistenceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [UserScopedPersistenceService] });
    service = TestBed.inject(UserScopedPersistenceService);
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('ignores malformed scoped data without touching unscoped legacy keys', () => {
    localStorage.setItem('nakama-cart-v1:reader-a', '{invalid');
    localStorage.setItem('nakama-wishlist-v1:reader-a', '[1,null,"manga-a","manga-a"]');
    localStorage.setItem('nakama-cart-v1', '["legacy"]');

    expect(service.loadCart('reader-a')).toEqual([]);
    expect(service.loadWishlist('reader-a')).toEqual(['manga-a']);
    expect(localStorage.getItem('nakama-cart-v1')).toBe('["legacy"]');
  });

  it('handles unavailable storage gracefully', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });

    expect(service.loadWishlist('reader-a')).toEqual([]);
    expect(service.saveWishlist('reader-a', ['manga-a'])).toBe(false);
  });

  it('persists carts and wishlists under separate user keys', () => {
    const item: CartItem = { product: product(), quantity: 2 };
    service.saveCart('reader-a', [item]);
    service.saveCart('reader-b', []);
    service.saveWishlist('reader-a', ['manga-a']);
    service.saveWishlist('reader-b', ['manga-b']);

    expect(service.loadCart('reader-a')).toEqual([item]);
    expect(service.loadCart('reader-b')).toEqual([]);
    expect(service.loadWishlist('reader-a')).toEqual(['manga-a']);
    expect(service.loadWishlist('reader-b')).toEqual(['manga-b']);
  });
});

function product(): MangaProduct {
  return {
    id: 'manga-a', title: 'Volume 1', series: 'Series', volume: 1, edition: 'Paperback',
    price: 450, originalPrice: 500, discountPercent: 10, coverImage: null, description: '',
    stock: 4, rating: 4.5, addedAt: '2026-01-01T00:00:00.000Z', sagaId: 'saga-a', sagaSlug: 'saga-a',
  };
}
