
import { CurrencyPipe } from '@angular/common';
import { StockStatusPipe } from '../../../../core/pipes/stock-status.pipe';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import {
  distinctUntilChanged,
  map,
  of,
  shareReplay,
  switchMap,
} from 'rxjs';

import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import { AuthService } from '../../../../core/services/auth.service';
import { CheckoutService } from '../../../../core/services/checkout.service';

import { ProductsActions } from '../../../products/state/products.actions';
import {
  selectProductsBySagaId,
  selectProductsHasError,
  selectProductsStatus,
} from '../../../products/state/products.selectors';

import { SagasActions } from '../../state/sagas.actions';
import {
  selectSagaBySlug,
  selectSagasHasError,
  selectSagasStatus,
} from '../../state/sagas.selectors';

import { Navbar } from '../../../../shared/components/navbar/navbar';
import { Footer } from '../../../../shared/components/footer/footer';

import { CartActions } from '../../../cart/state/cart.actions';
import { MAX_PRODUCT_QUANTITY } from '../../../cart/state/cart.reducer';
import { selectAllCartItems } from '../../../cart/state/cart.selectors';

import { WishlistActions } from '../../../wishlist/state/wishlist.actions';
import { selectAllWishlistProductIds } from '../../../wishlist/state/wishlist.selectors';

@Component({
  selector: 'app-saga-collection-page',
  imports: [CurrencyPipe, RouterLink, Navbar, Footer, StockStatusPipe],
  templateUrl: './saga-collection-page.html',
  styleUrl: './saga-collection-page.css',
})
export class SagaCollectionPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  private readonly checkoutService = inject(CheckoutService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly slug$ = this.route.paramMap.pipe(
    map((params) => params.get('slug')),
    distinctUntilChanged(),
  );

  private readonly saga$ = this.slug$.pipe(
    switchMap((slug) =>
      slug ? this.store.select(selectSagaBySlug(slug)) : of(null),
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  private readonly sagaStatus = toSignal(
    this.store.select(selectSagasStatus),
    { initialValue: 'idle' as const },
  );

  private readonly productsStatus = toSignal(
    this.store.select(selectProductsStatus),
    { initialValue: 'idle' as const },
  );

  readonly saga = toSignal(this.saga$, { initialValue: null });

  readonly products = toSignal(
    this.saga$.pipe(
      switchMap((saga) =>
        saga
          ? this.store.select(selectProductsBySagaId(saga.id))
          : of([] as MangaProduct[]),
      ),
      map((products) =>
        [...products].sort(
          (first, second) => first.volume - second.volume,
        ),
      ),
    ),
    { initialValue: [] as MangaProduct[] },
  );

  readonly loading = computed(
    () =>
      this.productsStatus() === 'idle' ||
      this.productsStatus() === 'loading' ||
      this.sagaStatus() === 'idle' ||
      this.sagaStatus() === 'loading',
  );

  readonly error = toSignal(
    this.store.select(selectSagasHasError),
    { initialValue: false },
  );

  readonly productsError = toSignal(
    this.store.select(selectProductsHasError),
    { initialValue: false },
  );

  readonly notFound = computed(
    () =>
      this.sagaStatus() === 'loaded' &&
      this.productsStatus() === 'loaded' &&
      !this.saga(),
  );

  readonly message = signal('');
  readonly failedCovers = signal<ReadonlySet<string>>(new Set());

  readonly cartItems = toSignal(
    this.store.select(selectAllCartItems),
    { initialValue: [] },
  );

  readonly wishlistProductIds = toSignal(
    this.store.select(selectAllWishlistProductIds),
    { initialValue: [] },
  );

  private messageTimeout?: number;

  ngOnInit(): void {
    this.store.dispatch(SagasActions.loadSagas());
    this.store.dispatch(ProductsActions.loadProducts());
  }

  ngOnDestroy(): void {
    if (this.messageTimeout !== undefined) {
      window.clearTimeout(this.messageTimeout);
    }
  }

  // Navigate to the selected manga's product details page.
  viewProduct(productId: string): void {
    void this.router.navigate(['/products', productId]);
  }

  onCoverError(productId: string): void {
    this.failedCovers.update(
      (failed) => new Set([...failed, productId]),
    );
  }

  handleCartAction(product: MangaProduct, event: MouseEvent): void {
    if (!this.authService.isAuthenticated()) {
      const trigger = event.currentTarget;

      this.authService.openAuthModal(
        trigger instanceof HTMLElement ? trigger : undefined,
        {
          action:
            this.cartQuantity(product.id) > 0
              ? 'go-to-cart'
              : 'add-to-cart',
          productId: product.id,
          productTitle: product.title,
        },
      );

      return;
    }

    if (this.cartQuantity(product.id) > 0) {
      void this.router.navigateByUrl('/cart');
    } else if (
      product.stock > 0 &&
      this.cartQuantity(product.id) <
        Math.min(MAX_PRODUCT_QUANTITY, product.stock)
    ) {
      this.store.dispatch(
        CartActions.addProductRequested({ product }),
      );
    } else {
      this.showMessage(
        'We could not add this item. Please check availability and try again.',
      );
    }
  }

  toggleWishlist(product: MangaProduct, event: MouseEvent): void {
    if (!this.authService.isAuthenticated()) {
      const trigger = event.currentTarget;

      this.authService.openAuthModal(
        trigger instanceof HTMLElement ? trigger : undefined,
      );

      return;
    }

    const added = !this.isWishlisted(product.id);

    this.store.dispatch(
      WishlistActions.productToggled({
        productId: product.id,
      }),
    );

    this.showMessage(
      added
        ? 'Added to your wishlist.'
        : 'Removed from your wishlist.',
    );
  }

  buyNow(product: MangaProduct, event: MouseEvent): void {
    if (!this.authService.isAuthenticated()) {
      const trigger = event.currentTarget;

      this.authService.openAuthModal(
        trigger instanceof HTMLElement ? trigger : undefined,
        {
          action: 'buy-now',
          productId: product.id,
          productTitle: product.title,
        },
      );

      return;
    }

    if (product.stock <= 0) return;

    this.checkoutService
      .beginCheckout(product.id, 1)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => this.showMessage(result.message));
  }

  cartQuantity(productId: string): number {
    return (
      this.cartItems().find(
        (item) => item.product.id === productId,
      )?.quantity ?? 0
    );
  }

  isWishlisted(productId: string): boolean {
    return this.wishlistProductIds().includes(productId);
  }

  private showMessage(message: string): void {
    this.message.set(message);

    if (this.messageTimeout !== undefined) {
      window.clearTimeout(this.messageTimeout);
    }

    this.messageTimeout = window.setTimeout(() => {
      this.message.set('');
      this.messageTimeout = undefined;
    }, 2600);
  }
}
