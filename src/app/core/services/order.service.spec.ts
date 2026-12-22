import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateOrderRequest, Order } from '../interfaces/order.interface';
import { OrderService, type CancellationResult } from './order.service';

const now = new Date('2026-12-17T12:00:00.000Z');

describe('OrderService', () => {
  let service: OrderService;
  let http: HttpTestingController;
  const dateCode = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(OrderService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => { http.verify(); TestBed.resetTestingModule(); vi.useRealTimers(); });

  it('allocates a readable order number and posts a snapshot to JSON Server', () => {
    let saved: Order | undefined;
    service.prepareOrderIdentity().subscribe((identity) => {
      const created = service.submitOrder(orderRequest, identity);
      created.subscribe((order) => saved = order);
    });
    const lookup = http.expectOne((request) => request.url === 'http://localhost:3000/orders');
    expect(lookup.request.method).toBe('GET');
    expect(lookup.request.params.get('createdAt_gte')).toBeTruthy();
    lookup.flush([{ ...existingOrder(), orderNumber: `NK-${dateCode}-001` }]);
    const create = http.expectOne('http://localhost:3000/orders');
    expect(create.request.method).toBe('POST');
    expect(create.request.body.orderNumber).toBe(`NK-${dateCode}-002`);
    expect(create.request.body.payment).toEqual({ method: 'cod', status: 'pending' });
    create.flush({ ...create.request.body, id: 'json-record-id' });
    expect(saved?.id).toBe('json-record-id');
  });

  it('loads only orders matching the authenticated user filter', () => {
    let loaded: Order[] = [];
    service.getOrdersForUser('reader-a').subscribe((orders) => loaded = orders);
    const request = http.expectOne((entry) => entry.url === 'http://localhost:3000/orders' && entry.params.get('userId') === 'reader-a');
    expect(request.request.method).toBe('GET');
    request.flush([existingOrder(), { ...existingOrder(), id: 'other-order', userId: 'reader-b' }]);
    expect(loaded.map((order) => order.userId)).toEqual(['reader-a']);
  });

  it('queries order details using both the route order ID and authenticated user ID', () => {
    let loaded: Order | null | undefined;
    service.getOrderForUser('order-a', 'reader-a').subscribe((order) => loaded = order);
    const request = http.expectOne((entry) => entry.url === 'http://localhost:3000/orders'
      && entry.params.get('id') === 'order-a' && entry.params.get('userId') === 'reader-a');
    request.flush([{ ...existingOrder(), id: 'order-a' }]);
    expect(loaded?.id).toBe('order-a');
    expect(loaded?.userId).toBe('reader-a');
  });

  it.each(['placed', 'confirmed'] as const)('cancels a %s order with reason and timestamp while preserving payment status', (status) => {
    const current: Order = {
      ...existingOrder(), id: 'order-a', status,
      payment: { method: 'upi', status: 'simulated_success' },
    };
    let result: CancellationResult | undefined;
    service.cancelOrder('order-a', 'reader-a', 'Ordered by mistake').subscribe((order) => result = order);
    const lookup = http.expectOne((entry) => entry.url === 'http://localhost:3000/orders'
      && entry.params.get('id') === 'order-a' && entry.params.get('userId') === 'reader-a');
    lookup.flush([current]);
    const update = http.expectOne('http://localhost:3000/orders/order-a');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.body.status).toBe('cancelled');
    expect(update.request.body.cancellation.reason).toBe('Ordered by mistake');
    expect(update.request.body.cancellation.cancelledAt).toBe(now.toISOString());
    expect(update.request.body.payment).toBeUndefined();
    update.flush({ ...current, ...update.request.body });
    expect(result?.order.status).toBe('cancelled');
    expect(result?.order.payment).toEqual({ method: 'upi', status: 'simulated_success' });
  });

  it('rejects an empty cancellation reason without making an API request', () => {
    let error: unknown;
    service.cancelOrder('order-a', 'reader-a', '  ').subscribe({ error: (caught: unknown) => error = caught });
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain('reason');
    http.expectNone((request) => request.url.includes('/orders'));
  });

  it.each(['processing', 'shipped', 'delivered', 'cancelled'] as const)('rejects %s status before issuing an update', (status) => {
    let error: unknown;
    service.cancelOrder('order-a', 'reader-a', 'No longer needed').subscribe({ error: (caught: unknown) => error = caught });
    http.expectOne((entry) => entry.url === 'http://localhost:3000/orders'
      && entry.params.get('id') === 'order-a' && entry.params.get('userId') === 'reader-a')
      .flush([{ ...existingOrder(), id: 'order-a', status }]);
    expect((error as Error).message).toContain('no longer be cancelled');
    http.expectNone('http://localhost:3000/orders/order-a');
  });
});

const orderRequest: CreateOrderRequest = {
  userId: 'reader-a', items: [], subtotal: 0, discountTotal: 0, deliveryCharge: 0, total: 0,
  deliveryAddress: { recipientName: 'Reader', mobileNumber: '9000000000', addressLine1: '12 Manga House', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001' },
  status: 'placed', payment: { method: 'cod', status: 'pending' }, cancellation: null,
};
function existingOrder(): Order {
  return {
    ...orderRequest, id: 'old-id', orderNumber: '', createdAt: now.toISOString(), updatedAt: now.toISOString(),
  };
}
