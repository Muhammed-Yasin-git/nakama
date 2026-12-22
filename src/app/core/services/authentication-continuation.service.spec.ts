import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthModalIntent } from '../interfaces/auth-modal-intent.interface';
import { AuthService } from './auth.service';
import { AuthenticationContinuationService } from './authentication-continuation.service';
import { CheckoutService } from './checkout.service';
import { NotificationService } from '../../shared/notifications/notification.service';

describe('AuthenticationContinuationService', () => {
  let service: AuthenticationContinuationService;
  let pendingIntent: ReturnType<typeof signal<AuthModalIntent | null>>;
  let clearPendingAuthIntent: ReturnType<typeof vi.fn>;
  let beginCheckout: ReturnType<typeof vi.fn>;
  let navigateByUrl: ReturnType<typeof vi.fn>;
  let show: ReturnType<typeof vi.fn>;
  let store: MockStore;

  beforeEach(() => {
    pendingIntent = signal<AuthModalIntent | null>({
      action: 'buy-now', productId: 'manga-47', productTitle: 'One Piece, Vol. 47', quantity: 2,
    });
    clearPendingAuthIntent = vi.fn(() => pendingIntent.set(null));
    beginCheckout = vi.fn(() => of({ status: 'navigated', message: 'Opening direct checkout.' }));
    navigateByUrl = vi.fn(() => Promise.resolve(true));
    show = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        AuthenticationContinuationService,
        provideMockStore(),
        { provide: AuthService, useValue: { pendingAuthIntent: pendingIntent, clearPendingAuthIntent } },
        { provide: CheckoutService, useValue: { beginCheckout } },
        { provide: Router, useValue: { navigateByUrl } },
        { provide: NotificationService, useValue: { show } },
      ],
    });
    store = TestBed.inject(MockStore);
    vi.spyOn(store, 'dispatch');
    service = TestBed.inject(AuthenticationContinuationService);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('continues an authenticated Buy Now intent as direct checkout without adding to cart', () => {
    service.continue(null);

    expect(clearPendingAuthIntent).toHaveBeenCalledOnce();
    expect(beginCheckout).toHaveBeenCalledWith('manga-47', 2);
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(show).not.toHaveBeenCalled();
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it('starts normal cart checkout for an authenticated cart return path', () => {
    pendingIntent.set(null);
    service.continue('/checkout');

    expect(navigateByUrl).toHaveBeenCalledWith('/checkout');
    expect(beginCheckout).not.toHaveBeenCalled();
    expect(store.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: '[Checkout] Cart Checkout Started' }));
  });

  it('ignores unsafe return paths', () => {
    pendingIntent.set(null);
    service.continue('//external.example');

    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('routes an authenticated administrator to the admin dashboard regardless of return URL', () => {
    pendingIntent.set(null);
    service.continue('/profile', 'admin');
    expect(navigateByUrl).toHaveBeenCalledWith('/admin/dashboard');
  });
});
