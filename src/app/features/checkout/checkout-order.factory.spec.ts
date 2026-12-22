import type { Address } from '../../core/interfaces/address.interface';
import type { MangaProduct } from '../../core/interfaces/manga-product.interface';
import { createOrderRequest, preferredDeliveryAddress, type CheckoutLine } from './checkout-order.factory';

describe('createOrderRequest', () => {
  it('uses current catalogue prices and computes original subtotal, discount and payable total', () => {
    const result = createOrderRequest('reader-a', 'home-a', [line(2)], [address()], [product()], 'cod', 0);
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.request.subtotal).toBe(1200);
    expect(result.request.discountTotal).toBe(200);
    expect(result.request.total).toBe(1000);
    expect(result.request.payment).toEqual({ method: 'cod', status: 'pending' });
    expect(result.request.deliveryAddress.postalCode).toBe('400001');
  });

  it('rejects empty cart, unowned address, missing product, invalid quantity and insufficient stock', () => {
    expect(createOrderRequest('reader-a', 'home-a', [], [address()], [product()], 'cod', 0).valid).toBe(false);
    expect(createOrderRequest('reader-b', 'home-a', [line(1)], [address()], [product()], 'cod', 0).valid).toBe(false);
    expect(createOrderRequest('reader-a', 'home-a', [line(1)], [address()], [], 'cod', 0).valid).toBe(false);
    expect(createOrderRequest('reader-a', 'home-a', [line(6)], [address()], [product()], 'cod', 0).valid).toBe(false);
    expect(createOrderRequest('reader-a', 'home-a', [line(3)], [address()], [{ ...product(), stock: 2 }], 'cod', 0).valid).toBe(false);
    expect(createOrderRequest('reader-a', 'home-a', [line(1)], [address()], [{ ...product(), stock: 0 }], 'cod', 0).valid).toBe(false);
  });

  it('records UPI as simulated success only', () => {
    const result = createOrderRequest('reader-a', 'home-a', [line(1)], [address()], [product()], 'upi', 0);
    expect(result.valid && result.request.payment).toEqual({ method: 'upi', status: 'simulated_success' });
  });

  it('rejects unlisted products and requests explicit review when the displayed price is stale', () => {
    expect(createOrderRequest('reader-a', 'home-a', [line(1)], [address()], [{ ...product(), isListed: false }], 'cod', 0)).toMatchObject({ valid: false, message: expect.stringContaining('no longer available') });
    const changed = createOrderRequest('reader-a', 'home-a', [{ ...line(1), expectedUnitPrice: 500 }], [address()], [{ ...product(), price: 525 }], 'cod', 0);
    expect(changed).toMatchObject({ valid: false, priceChanges: [{ price: 525 }], message: expect.stringContaining('confirm it') });
  });

  it('prefers the default saved address while allowing a different selected address', () => {
    const home = address();
    const work = { ...address(), id: 'work-a', label: 'work' as const, recipientName: 'Work Reader', isDefault: false };
    const savedAddresses = [work, { ...home, isDefault: true }];
    expect(preferredDeliveryAddress(savedAddresses)?.id).toBe('home-a');
    const result = createOrderRequest('reader-a', 'work-a', [line(1)], savedAddresses, [product()], 'cod', 0);
    expect(result.valid && result.request.deliveryAddress.recipientName).toBe('Work Reader');
  });
});

function line(quantity: number, productId = 'vol-1'): CheckoutLine { return { productId, quantity }; }
function product(): MangaProduct {
  return {
    id: 'vol-1', title: 'One Piece, Vol. 1', series: 'One Piece', volume: 1, edition: 'English paperback',
    price: 500, originalPrice: 600, discountPercent: 17, coverImage: '/one-piece.jpg', description: '',
    stock: 5, rating: 4.8, addedAt: '2026-12-17T00:00:00Z', sagaId: 'east-blue', sagaSlug: 'east-blue',
  };
}
function address(): Address {
  return {
    id: 'home-a', userId: 'reader-a', label: 'home', recipientName: 'Reader', mobileNumber: '9000000000',
    addressLine1: '12 Manga House', addressLine2: 'Story Street', city: 'Mumbai', state: 'Maharashtra',
    postalCode: '400001', isDefault: true, createdAt: '2026-01-01', updatedAt: '2026-01-01',
  };
}
