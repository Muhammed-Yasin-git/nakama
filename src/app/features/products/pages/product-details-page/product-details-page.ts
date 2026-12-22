import { CurrencyPipe } from '@angular/common';
import { StockStatusPipe } from '../../../../core/pipes/stock-status.pipe';
import { Component, computed, DestroyRef, effect, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { distinctUntilChanged, map, of, shareReplay, switchMap } from 'rxjs';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { AuthModalIntent } from '../../../../core/interfaces/auth-modal-intent.interface';
import { AuthService } from '../../../../core/services/auth.service';
import { CheckoutService } from '../../../../core/services/checkout.service';
import { ProductsActions } from '../../state/products.actions';
import { selectListedProductById, selectProductsHasError, selectProductsLoaded, selectProductsLoading } from '../../state/products.selectors';
import { SagasActions } from '../../../sagas/state/sagas.actions';
import { selectSagaById, selectSagasHasError } from '../../../sagas/state/sagas.selectors';
import { Footer } from '../../../../shared/components/footer/footer';
import { Navbar } from '../../../../shared/components/navbar/navbar';
import { CartActions } from '../../../cart/state/cart.actions';
import { MAX_PRODUCT_QUANTITY } from '../../../cart/state/cart.reducer';
import { selectAllCartItems } from '../../../cart/state/cart.selectors';
import { WishlistActions } from '../../../wishlist/state/wishlist.actions';
import { selectAllWishlistProductIds } from '../../../wishlist/state/wishlist.selectors';

interface PendingProductIntent {
  intent: AuthModalIntent;
  quantity: number;
}

@Component({
  selector: 'app-product-details-page',
  standalone: true,
  imports: [CurrencyPipe, RouterLink, Navbar, Footer, StockStatusPipe],
  templateUrl: './product-details-page.html',
  styleUrl: './product-details-page.css',
})
export class ProductDetailsPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);
  private readonly productId$ = this.route.paramMap.pipe(
    map((params) => params.get('id')),
    distinctUntilChanged(),
  );
  private readonly product$ = this.productId$.pipe(
    switchMap((id) => id ? this.store.select(selectListedProductById(id)) : of(null)),
    shareReplay({ bufferSize: 1, refCount: true }),
  );
  readonly product = toSignal(this.product$, { initialValue: null });
  readonly saga = toSignal(this.product$.pipe(
    switchMap((product) => product ? this.store.select(selectSagaById(product.sagaId)) : of(null)),
  ), { initialValue: null });
  readonly loading = toSignal(this.store.select(selectProductsLoading), { initialValue: true });
  readonly error = toSignal(this.store.select(selectProductsHasError), { initialValue: false });
  private readonly productsLoaded = toSignal(this.store.select(selectProductsLoaded), { initialValue: false });
  readonly notFound = computed(() => this.productsLoaded() && !this.product());
  readonly cartItems = toSignal(this.store.select(selectAllCartItems), { initialValue: [] });
  readonly wishlistProductIds = toSignal(this.store.select(selectAllWishlistProductIds), { initialValue: [] });
  readonly sagaError = toSignal(this.store.select(selectSagasHasError), { initialValue: false });
  readonly imageFailed = signal(false);
  readonly quantity = signal(1);
  readonly adding = signal(false);
  readonly pendingIntent = signal<PendingProductIntent | null>(null);
  readonly message = signal('');
  readonly cartQuantity = computed(() => {
    const current = this.product();
    return current ? this.quantityFor(current.id) : 0;
  });
  readonly maxSelectableQuantity = computed(() => {
    const current = this.product();
    return current ? Math.max(0, Math.min(MAX_PRODUCT_QUANTITY, current.stock) - this.quantityFor(current.id)) : 0;
  });

  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly checkoutService = inject(CheckoutService);
  private messageTimer?: number;
  private addTimer?: number;
  private readonly pendingIntentEffect = effect(() => {
    const user = this.authService.currentUser();
    const intent = this.authService.pendingAuthIntent();
    const product = this.product();
    if (!user || !intent || !product || intent.productId !== product.id) return;
    this.pendingIntent.set({ intent, quantity: intent.quantity ?? 1 });
  });

  ngOnInit(): void {
    this.store.dispatch(ProductsActions.loadProducts());
    this.store.dispatch(SagasActions.loadSagas());
    this.product$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((product) => {
      this.imageFailed.set(false);
      this.quantity.set(1);
      this.pendingIntent.set(null);
    });
  }

  ngOnDestroy(): void {
    if (this.messageTimer !== undefined) window.clearTimeout(this.messageTimer);
    if (this.addTimer !== undefined) window.clearTimeout(this.addTimer);
  }

  changeQuantity(delta: number): void {
    const maximum = this.maxSelectableQuantity();
    if (maximum <= 0) return;
    this.quantity.update((value) => Math.max(1, Math.min(maximum, value + delta)));
  }

  addToCart(event: MouseEvent, quantity = this.quantity()): void {
    const product = this.product();
    if (!product || this.adding()) return;
    const validated = this.validateQuantity(product, quantity);
    if (validated.quantity <= 0) return;
    quantity = validated.quantity;
    if (!this.authService.isAuthenticated()) {
      this.openAuthPrompt(product, 'add-to-cart', event, quantity);
      return;
    }

    this.adding.set(true);
    const before = this.quantityFor(product.id);
    this.store.dispatch(CartActions.addProductRequested({ product, quantity }));
    const added = this.quantityFor(product.id) > before;
    if (added && !validated.limited) {
      this.showMessage(quantity === 1 ? 'Added to cart.' : `${quantity} copies added to cart.`);
    } else if (added) {
      this.showMessage(validated.message);
    } else {
      this.showMessage('We could not add this volume. Please try again.');
    }
    this.addTimer = window.setTimeout(() => {
      this.adding.set(false);
      this.addTimer = undefined;
    }, 380);
  }

  buyNow(event: MouseEvent, quantity = this.quantity()): void {
    const product = this.product();
    if (!product || product.stock <= 0) return;
    const validated = this.validateQuantity(product, quantity);
    if (validated.quantity <= 0) return;
    quantity = validated.quantity;
    if (!this.authService.isAuthenticated()) {
      this.openAuthPrompt(product, 'buy-now', event, quantity);
      return;
    }
    this.checkoutService
      .beginCheckout(product.id, quantity)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => this.showMessage(
        validated.limited ? `${validated.message} ${result.message}` : result.message,
      ));
  }

  private validateQuantity(product: MangaProduct, requested: number): { quantity: number; limited: boolean; message: string } {
    const requestedQuantity = Number.isFinite(requested) ? Math.max(1, Math.floor(requested)) : 1;
    const currentInCart = this.quantityFor(product.id);
    const available = Math.max(0, Math.min(MAX_PRODUCT_QUANTITY, product.stock) - currentInCart);
    const quantity = Math.min(requestedQuantity, available);
    const exceedsProductLimit = requestedQuantity > MAX_PRODUCT_QUANTITY
      || currentInCart + requestedQuantity > MAX_PRODUCT_QUANTITY;
    const limited = quantity < requestedQuantity;

    if (quantity > 0) this.quantity.set(quantity);
    if (limited) {
      const message = exceedsProductLimit
        ? 'Maximum 5 units allowed per product.'
        : `Only ${available} additional ${available === 1 ? 'unit is' : 'units are'} available in stock.`;
      this.showMessage(message);
      return { quantity, limited, message };
    }
    if (available === 0) {
      this.showMessage(product.stock <= currentInCart
        ? 'This volume is already at the maximum allowed quantity.'
        : 'This volume is currently out of stock.');
      return { quantity: 0, limited: true, message: 'Maximum 5 units allowed per product.' };
    }
    return { quantity, limited: false, message: '' };
  }

  toggleWishlist(event: MouseEvent): void {
    const product = this.product();
    if (!product) return;
    if (!this.authService.isAuthenticated()) {
      const trigger = event.currentTarget;
      this.authService.openAuthModal(trigger instanceof HTMLElement ? trigger : undefined);
      return;
    }
    const added = !this.isWishlisted(product.id);
    this.store.dispatch(WishlistActions.productToggled({ productId: product.id }));
    this.showMessage(added ? 'Added to your wishlist.' : 'Removed from your wishlist.');
  }

  quantityFor(productId: string): number {
    return this.cartItems().find((item) => item.product.id === productId)?.quantity ?? 0;
  }

  isWishlisted(productId: string): boolean {
    return this.wishlistProductIds().includes(productId);
  }

  continueAfterSignIn(): void {
    const pending = this.pendingIntent();
    const product = this.product();
    if (!pending || !product || !this.authService.isAuthenticated()) return;
    this.pendingIntent.set(null);
    this.authService.clearPendingAuthIntent();
    switch (pending.intent.action) {
      case 'add-to-cart':
        this.addToCart(new MouseEvent('click'), pending.quantity);
        break;
      case 'go-to-cart':
        void this.router.navigateByUrl('/cart');
        break;
      case 'buy-now':
        this.buyNow(new MouseEvent('click'), pending.quantity);
        break;
    }
  }

  private openAuthPrompt(
    product: MangaProduct,
    action: AuthModalIntent['action'],
    event: MouseEvent,
    quantity: number,
  ): void {
    const trigger = event.currentTarget;
    this.authService.openAuthModal(trigger instanceof HTMLElement ? trigger : undefined, {
      action,
      productId: product.id,
      productTitle: product.title,
      quantity,
    });
  }

  private showMessage(message: string): void {
    this.message.set(message);
    if (this.messageTimer !== undefined) window.clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(() => {
      this.message.set('');
      this.messageTimer = undefined;
    }, 2800);
  }
}
