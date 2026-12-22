import { TestBed } from '@angular/core/testing';
import type { Action } from '@ngrx/store';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { MockStore } from '@ngrx/store/testing';
import { firstValueFrom, of, Subject, take, toArray, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Address } from '../../../core/interfaces/address.interface';
import type { CheckoutMode, DirectPurchaseIntent } from '../../../core/interfaces/checkout.interface';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../core/interfaces/order.interface';
import { DemoPaymentService } from '../../../core/services/demo-payment.service';
import { OrderService } from '../../../core/services/order.service';
import { ProductService } from '../../../core/services/product.service';
import { CartActions } from '../../cart/state/cart.actions';
import { cartReducer, initialCartState } from '../../cart/state/cart.reducer';
import { initialAuthState } from '../../auth/state/auth.reducer';
import { addressesReducer, initialAddressesState } from '../../addresses/state/addresses.reducer';
import { AddressesActions } from '../../addresses/state/addresses.actions';
import { CheckoutActions } from './checkout.actions';
import { CheckoutEffects } from './checkout.effects';
import { initialCheckoutState } from './checkout.reducer';
import { productsAdapter, productsReducer } from '../../products/state/products.reducer';
import { ProductsActions } from '../../products/state/products.actions';

describe('CheckoutEffects', () => {
  let actions$: Subject<Action>;
  let effects: CheckoutEffects;
  let store: MockStore;
  let productService: { getMangaProducts: ReturnType<typeof vi.fn>; updateProductStock: ReturnType<typeof vi.fn> };
  let orderService: { prepareOrderIdentity: ReturnType<typeof vi.fn>; submitOrder: ReturnType<typeof vi.fn> };
  let demoPayment: { simulate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    actions$ = new Subject<Action>();
    productService = {
      getMangaProducts: vi.fn(() => of([product()])),
      updateProductStock: vi.fn((id: string, stock: number) => of(product(id, stock))),
    };
    orderService = { prepareOrderIdentity: vi.fn(() => of({ id: 'order-id', orderNumber: 'NK-20261217-001', createdAt: '2026-12-17T00:00:00Z', updatedAt: '2026-12-17T00:00:00Z' })), submitOrder: vi.fn(() => of(order())) };
    demoPayment = { simulate: vi.fn((outcome: string) => of(outcome === 'success' ? 'simulated_success' : 'simulated_failure')) };
    TestBed.configureTestingModule({ providers: [
      CheckoutEffects,
      provideMockActions(() => actions$),
      provideMockStore({ initialState: rootState() }),
      { provide: ProductService, useValue: productService },
      { provide: OrderService, useValue: orderService },
      { provide: DemoPaymentService, useValue: demoPayment },
    ] });
    effects = TestBed.inject(CheckoutEffects);
    store = TestBed.inject(MockStore);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('creates a COD order from revalidated catalogue data', async () => {
    const result = firstValueFrom(effects.purchase$.pipe(take(1)));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    await expect(result).resolves.toEqual(CheckoutActions.orderCreated({ order: order() }));
    expect(productService.getMangaProducts).toHaveBeenCalledOnce();
    expect(orderService.submitOrder).toHaveBeenCalledOnce();
    expect(demoPayment.simulate).not.toHaveBeenCalled();
  });

  it('does not create an order after simulated UPI failure', async () => {
    const result = firstValueFrom(effects.purchase$.pipe(take(2), toArray()));
    actions$.next(CheckoutActions.upiSimulationRequested({ addressId: 'address-a', outcome: 'failure' }));
    await expect(result).resolves.toEqual([
      CheckoutActions.paymentSimulationStarted(),
      CheckoutActions.paymentSimulationFailed({ message: 'The demo payment simulation failed. Your cart is unchanged; you can try again.' }),
    ]);
    expect(orderService.prepareOrderIdentity).not.toHaveBeenCalled();
    expect(orderService.submitOrder).not.toHaveBeenCalled();
  });

  it('creates an order only after simulated UPI success and keeps status simulated', async () => {
    orderService.submitOrder.mockReturnValueOnce(of(order('upi')));
    const result = firstValueFrom(effects.purchase$.pipe(take(3), toArray()));
    actions$.next(CheckoutActions.upiSimulationRequested({ addressId: 'address-a', outcome: 'success' }));
    const emitted = await result;
    expect(emitted[0]).toEqual(CheckoutActions.paymentSimulationStarted());
    expect(emitted[1]).toEqual(CheckoutActions.orderCreationStarted());
    expect(emitted[2]).toEqual(CheckoutActions.orderCreated({ order: order('upi') }));
    expect(orderService.submitOrder).toHaveBeenCalledOnce();
  });

  it('uses only the direct Buy Now line even when the cart contains multiple products and that product already exists there', async () => {
    store.setState(rootState('direct', { productId: 'vol-2', quantity: 3 }, [
      { product: product(), quantity: 2 },
      { product: product('vol-2'), quantity: 1 },
    ]));
    productService.getMangaProducts.mockReturnValue(of([product(), product('vol-2')]));
    const result = firstValueFrom(effects.purchase$.pipe(take(3), toArray()));
    actions$.next(CheckoutActions.upiSimulationRequested({ addressId: 'address-a', outcome: 'success' }));
    await result;
    const request = orderService.submitOrder.mock.calls[0]?.[0] as { items: { productId: string; quantity: number }[] };
    expect(request.items.map(({ productId, quantity }) => ({ productId, quantity }))).toEqual([{ productId: 'vol-2', quantity: 3 }]);
    expect(request.items).toHaveLength(1);
  });

  it('creates a direct COD order with only the selected product and quantity', async () => {
    store.setState(rootState('direct', { productId: 'vol-2', quantity: 2 }, [
      { product: product(), quantity: 4 },
    ]));
    productService.getMangaProducts.mockReturnValue(of([product(), product('vol-2')]));
    const result = firstValueFrom(effects.purchase$.pipe(take(1)));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    await result;
    const request = orderService.submitOrder.mock.calls[0]?.[0] as { items: { productId: string; quantity: number }[] };
    expect(request.items.map(({ productId, quantity }) => ({ productId, quantity }))).toEqual([{ productId: 'vol-2', quantity: 2 }]);
    expect(demoPayment.simulate).not.toHaveBeenCalled();
  });

  it('rejects a direct quantity that exceeds refreshed stock without creating an order', async () => {
    store.setState(rootState('direct', { productId: 'vol-2', quantity: 4 }));
    productService.getMangaProducts.mockReturnValue(of([product('vol-2', 2)]));
    const result = firstValueFrom(effects.purchase$.pipe(take(1)));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    await expect(result).resolves.toEqual(CheckoutActions.orderCreationFailed({ message: 'Only 2 copies are available for One Piece, vol-2.' }));
    expect(orderService.submitOrder).not.toHaveBeenCalled();
  });

  it('revalidates listed status and does not simulate UPI, update stock or create an order for a newly unlisted product', async () => {
    store.setState(rootState('direct', { productId: 'vol-2', quantity: 1 }));
    productService.getMangaProducts.mockReturnValue(of([{ ...product('vol-2'), isListed: false }]));
    const result = firstValueFrom(effects.purchase$.pipe(take(1)));
    actions$.next(CheckoutActions.upiSimulationRequested({ addressId: 'address-a', outcome: 'success' }));
    await expect(result).resolves.toMatchObject({ type: CheckoutActions.orderCreationFailed.type, message: expect.stringContaining('no longer available') });
    expect(demoPayment.simulate).not.toHaveBeenCalled();
    expect(productService.updateProductStock).not.toHaveBeenCalled();
    expect(orderService.submitOrder).not.toHaveBeenCalled();
  });

  it('requires an explicit second confirmation when the latest catalogue price changes', async () => {
    productService.getMangaProducts.mockReturnValue(of([{ ...product(), price: 525 }]));
    const result = firstValueFrom(effects.purchase$.pipe(take(2), toArray()));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    const emitted = await result;
    expect(emitted[0].type).toBe(ProductsActions.productsLoadSucceeded.type);
    expect(emitted[1]).toMatchObject({ type: CheckoutActions.priceReviewRequired.type, message: expect.stringContaining('updated total') });
    expect(orderService.submitOrder).not.toHaveBeenCalled();
    expect(productService.updateProductStock).not.toHaveBeenCalled();
  });

  it('does not proceed when the current catalogue API fails', async () => {
    productService.getMangaProducts.mockReturnValue(throwError(() => new Error('offline')));
    const result = firstValueFrom(effects.purchase$.pipe(take(1)));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    await expect(result).resolves.toEqual(CheckoutActions.orderCreationFailed({ message: 'We could not place your order. Your cart has been kept; please try again.' }));
    expect(productService.updateProductStock).not.toHaveBeenCalled();
    expect(orderService.submitOrder).not.toHaveBeenCalled();
  });

  it('rejects a product removed from the current catalogue without changing inventory or creating an order', async () => {
    productService.getMangaProducts.mockReturnValue(of([]));
    const result = firstValueFrom(effects.purchase$.pipe(take(1)));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    await expect(result).resolves.toMatchObject({ type: CheckoutActions.orderCreationFailed.type, message: expect.stringContaining('One Piece, vol-1') });
    expect(productService.updateProductStock).not.toHaveBeenCalled();
    expect(orderService.submitOrder).not.toHaveBeenCalled();
  });

  it('uses every cart line for ordinary cart checkout', async () => {
    store.setState(rootState('cart', null, [
      { product: product(), quantity: 2 },
      { product: product('vol-2'), quantity: 1 },
    ]));
    productService.getMangaProducts.mockReturnValue(of([product(), product('vol-2')]));
    const result = firstValueFrom(effects.purchase$.pipe(take(1)));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    await result;
    const request = orderService.submitOrder.mock.calls[0]?.[0] as { items: { productId: string; quantity: number }[] };
    expect(request.items.map((item) => [item.productId, item.quantity])).toEqual([['vol-1', 2], ['vol-2', 1]]);
  });

  it('preserves the cart after API failure and ignores duplicate submission while busy', async () => {
    orderService.submitOrder.mockReturnValue(throwError(() => new Error('offline')));
    const failureResult = firstValueFrom(effects.purchase$.pipe(take(1)));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    await expect(failureResult).resolves.toEqual(CheckoutActions.orderCreationFailed({ message: 'We could not place your order. Your cart has been kept; please try again.' }));

    const pendingOrder = new Subject<Order>();
    orderService.submitOrder.mockReturnValue(pendingOrder);
    const subscription = effects.purchase$.subscribe();
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    actions$.next(CheckoutActions.codOrderRequested({ addressId: 'address-a' }));
    expect(orderService.submitOrder).toHaveBeenCalledTimes(2);
    pendingOrder.next(order());
    subscription.unsubscribe();
  });

  it('clears the cart only after an order-created action', async () => {
    let cleared = false;
    const subscription = effects.clearCartAfterOrder$.subscribe(() => cleared = true);
    store.setState(rootState('direct', { productId: 'vol-2', quantity: 1 }, [{ product: product(), quantity: 1 }]));
    actions$.next(CheckoutActions.orderCreated({ order: order() }));
    expect(cleared).toBe(false);
    store.setState(rootState('cart', null, [{ product: product(), quantity: 1 }]));
    const result = firstValueFrom(effects.clearCartAfterOrder$.pipe(take(1)));
    actions$.next(CheckoutActions.orderCreated({ order: order() }));
    await expect(result).resolves.toEqual(CartActions.cartCleared());
    subscription.unsubscribe();
  });
});

function product(id = 'vol-1', stock = 5): MangaProduct {
  return {
    id, title: `One Piece, ${id}`, series: 'One Piece', volume: 1, edition: 'English paperback',
    price: 500, originalPrice: 600, discountPercent: 17, coverImage: '/one-piece.jpg', description: '',
    stock, rating: 4.8, addedAt: '2026-12-17T00:00:00Z', sagaId: 'east-blue', sagaSlug: 'east-blue',
  };
}

function rootState(mode: CheckoutMode = 'cart', directPurchase: DirectPurchaseIntent | null = null, cartItems = [{ product: product(), quantity: 2 }]) {
  const products = [...cartItems.map((item) => item.product), ...(directPurchase ? [product(directPurchase.productId)] : [])];
  return {
    auth: { ...initialAuthState, currentUser: { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' }, status: 'authenticated' as const, sessionRestored: true },
    cart: cartReducer(initialCartState, CartActions.userScopeLoaded({ userId: 'reader-a', items: cartItems })),
    addresses: addressesReducer(initialAddressesState, AddressesActions.loadSucceeded({ userId: 'reader-a', addresses: [address()] })),
    checkout: { ...initialCheckoutState, mode, directPurchase },
    products: productsAdapter.setAll(products, productsReducer(undefined, { type: '@@init' })),
  };
}
function address(): Address {
  return {
    id: 'address-a', userId: 'reader-a', label: 'home', recipientName: 'Reader', mobileNumber: '9000000000',
    addressLine1: '12 Manga House', addressLine2: 'Story Street', city: 'Mumbai', state: 'Maharashtra',
    postalCode: '400001', isDefault: true, createdAt: '2026-01-01', updatedAt: '2026-01-01',
  };
}
function order(method: 'cod' | 'upi' = 'cod'): Order {
  return {
    id: 'order-id', orderNumber: 'NK-20261217-001', userId: 'reader-a', items: [], subtotal: 1200,
    discountTotal: 200, deliveryCharge: 0, total: 1000, deliveryAddress: {
      recipientName: 'Reader', mobileNumber: '9000000000', addressLine1: '12 Manga House',
      addressLine2: 'Story Street', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001',
    }, status: 'placed', payment: method === 'cod' ? { method: 'cod', status: 'pending' } : { method: 'upi', status: 'simulated_success' },
    cancellation: null, createdAt: '2026-12-17T00:00:00Z', updatedAt: '2026-12-17T00:00:00Z',
  };
}
