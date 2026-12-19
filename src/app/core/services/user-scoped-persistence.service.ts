import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import type { CartItem } from '../interfaces/cart-item.interface';
import type { MangaProduct } from '../interfaces/manga-product.interface';

@Injectable({ providedIn: 'root' })
export class UserScopedPersistenceService {
  private readonly platformId = inject(PLATFORM_ID);

  loadCart(userId: string): CartItem[] {
    const stored = this.read(this.cartKey(userId));
    return Array.isArray(stored) ? stored.filter(isCartItem) : [];
  }

  saveCart(userId: string, items: CartItem[]): boolean {
    return this.write(this.cartKey(userId), items);
  }

  loadWishlist(userId: string): string[] {
    const stored = this.read(this.wishlistKey(userId));
    return Array.isArray(stored)
      ? [...new Set(stored.filter((id: unknown): id is string => typeof id === 'string'))]
      : [];
  }

  saveWishlist(userId: string, productIds: string[]): boolean {
    return this.write(this.wishlistKey(userId), productIds);
  }

  private cartKey(userId: string): string {
    return `nakama-cart-v1:${userId}`;
  }

  private wishlistKey(userId: string): string {
    return `nakama-wishlist-v1:${userId}`;
  }

  private read(key: string): unknown {
    if (!isPlatformBrowser(this.platformId)) return null;

    try {
      const value = window.localStorage.getItem(key);
      return value === null ? null : JSON.parse(value);
    } catch {
      return null;
    }
  }

  private write(key: string, value: unknown): boolean {
    if (!isPlatformBrowser(this.platformId)) return true;

    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null || !('product' in value) || !('quantity' in value)) {
    return false;
  }

  const item = value as { product: unknown; quantity: unknown };
  if (typeof item.product !== 'object' || item.product === null || typeof item.quantity !== 'number') {
    return false;
  }

  const product = item.product as Partial<MangaProduct>;
  return typeof product.id === 'string' && Number.isInteger(item.quantity) && item.quantity > 0;
}
