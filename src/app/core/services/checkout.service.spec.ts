import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CartItem } from '../interfaces/cart-item.interface';
import type { MangaProduct } from '../interfaces/manga-product.interface';
import { AuthService } from './auth.service';
import { CheckoutService } from './checkout.service';
import { CheckoutActions } from '../../features/checkout/state/checkout.actions';
import { CartActions } from '../../features/cart/state/cart.actions';
import { cartReducer, initialCartState } from '../../features/cart/state/cart.reducer';
import { initialAuthState } from '../../features/auth/state/auth.reducer';

describe('CheckoutService', () => {
  let service: CheckoutService;
  let store: MockStore;
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let authenticated: boolean;

  beforeEach(() => {
    authenticated = true;
    router = { navigateByUrl: vi.fn(() => Promise.resolve(true)) };
    TestBed.configureTestingModule({ providers: [
      CheckoutService,
      provideMockStore({ initialState: makeRootState([{ product: product(), quantity: 4 }]) }),
      { provide: AuthService, useValue: { isAuthenticated: () => authenticated } },
      { provide: Router, useValue: router },
    ] });
    store = TestBed.inject(MockStore);
    vi.spyOn(store, 'dispatch');
    service = TestBed.inject(CheckoutService);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('starts a transient direct checkout without changing an existing cart line', async () => {
    store.setState(makeRootState([{ product: product(), quantity: 4 }]));
    const result = await firstValueFrom(service.beginCheckout('vol-1', 2));

    expect(store.dispatch).toHaveBeenCalledWith(CheckoutActions.directPurchaseStarted({ productId: 'vol-1', quantity: 2 }));
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: CartActions.addProductRequested.type }));
    expect(router.navigateByUrl).toHaveBeenCalledWith('/checkout');
    expect(result.status).toBe('navigated');
  });

  it('keeps the requested direct quantity even when that product is already in the cart', async () => {
    await firstValueFrom(service.beginCheckout('vol-1', 1));
    expect(store.dispatch).toHaveBeenCalledWith(CheckoutActions.directPurchaseStarted({ productId: 'vol-1', quantity: 1 }));
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: CartActions.addProductRequested.type }));
  });

  it('does not dispatch or navigate when the user is not authenticated', async () => {
    authenticated = false;
    const result = await firstValueFrom(service.beginCheckout('vol-1', 1));
    expect(result.status).toBe('unavailable');
    expect(store.dispatch).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, 6])('rejects invalid direct quantity %s before navigation', async (quantity) => {
    const result = await firstValueFrom(service.beginCheckout('vol-1', quantity));
    expect(result.status).toBe('unavailable');
    expect(store.dispatch).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('clears the transient intent if navigation fails without touching the cart', async () => {
    router.navigateByUrl.mockResolvedValueOnce(false);
    const result = await firstValueFrom(service.beginCheckout('vol-1', 1));
    expect(result.status).toBe('unavailable');
    expect(store.dispatch).toHaveBeenNthCalledWith(1, CheckoutActions.directPurchaseStarted({ productId: 'vol-1', quantity: 1 }));
    expect(store.dispatch).toHaveBeenNthCalledWith(2, CheckoutActions.checkoutLeft());
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: CartActions.cartCleared.type }));
  });
});

function product(): MangaProduct {
  return {
    id: 'vol-1', title: 'One Piece, Vol. 1', series: 'One Piece', volume: 1, edition: 'English paperback',
    price: 500, originalPrice: 600, discountPercent: 17, coverImage: '/one-piece.jpg', description: '',
    stock: 5, rating: 4.8, addedAt: '2026-12-17T00:00:00Z', sagaId: 'east-blue', sagaSlug: 'east-blue',
  };
}

function makeRootState(items: CartItem[]) {
  return {
    auth: { ...initialAuthState, currentUser: { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' }, status: 'authenticated' as const, sessionRestored: true },
    cart: cartReducer(initialCartState, CartActions.userScopeLoaded({ userId: 'reader-a', items })),
  };
}
