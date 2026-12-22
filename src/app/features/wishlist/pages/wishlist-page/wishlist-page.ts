
import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { toSignal } from '@angular/core/rxjs-interop';

import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import { StockStatusPipe } from '../../../../core/pipes/stock-status.pipe';

import { Navbar } from '../../../../shared/components/navbar/navbar';
import { Footer } from '../../../../shared/components/footer/footer';
import { ConfirmModal } from '../../../../shared/components/confirm-modal/confirm-modal';

import { ProductsActions } from '../../../products/state/products.actions';
import {
  selectListedProducts,
  selectProductsHasError,
  selectProductsResolved,
} from '../../../products/state/products.selectors';

import { CartActions } from '../../../cart/state/cart.actions';
import { MAX_PRODUCT_QUANTITY } from '../../../cart/state/cart.reducer';
import { selectAllCartItems } from '../../../cart/state/cart.selectors';

import { WishlistActions } from '../../state/wishlist.actions';
import {
  selectAllWishlistProductIds,
  selectWishlistPersistenceAvailable,
} from '../../state/wishlist.selectors';

@Component({
  selector: 'app-wishlist-page',
  imports: [
    CurrencyPipe,
    RouterLink,
    StockStatusPipe,
    Navbar,
    Footer,
    ConfirmModal,
  ],
  templateUrl: './wishlist-page.html',
  styleUrl: './wishlist-page.css',
})
export class WishlistPage implements OnInit {
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  readonly productIds = toSignal(
    this.store.select(selectAllWishlistProductIds),
    { initialValue: [] as string[] },
  );

  readonly persistenceAvailable = toSignal(
    this.store.select(selectWishlistPersistenceAvailable),
    { initialValue: true },
  );

  private readonly listedProducts = toSignal(
    this.store.select(selectListedProducts),
    { initialValue: [] as MangaProduct[] },
  );

  readonly productsResolved = toSignal(
    this.store.select(selectProductsResolved),
    { initialValue: false },
  );

  readonly productsError = toSignal(
    this.store.select(selectProductsHasError),
    { initialValue: false },
  );

  private readonly cartItems = toSignal(
    this.store.select(selectAllCartItems),
    { initialValue: [] },
  );

  readonly products = computed(() => {
    const ids = new Set(this.productIds());
    return this.listedProducts().filter((product) => ids.has(product.id));
  });

  readonly unavailableIds = computed(() => {
    const available = new Set(
      this.listedProducts().map((product) => product.id),
    );

    return this.productIds().filter((id) => !available.has(id));
  });

  readonly failedCovers = signal<ReadonlySet<string>>(new Set());
  readonly message = signal('');
  readonly clearWishlistModalOpen = signal(false);

  ngOnInit(): void {
    this.store.dispatch(ProductsActions.loadProducts());
  }

  retry(): void {
    this.store.dispatch(ProductsActions.loadProducts());
  }

  remove(productId: string): void {
    this.store.dispatch(
      WishlistActions.productRemoved({ productId }),
    );
  }

  openClearWishlistModal(): void {
    if (this.productIds().length === 0) return;

    this.clearWishlistModalOpen.set(true);
  }

  closeClearWishlistModal(): void {
    this.clearWishlistModalOpen.set(false);
  }

  confirmClearWishlist(): void {
    if (this.productIds().length === 0) {
      this.closeClearWishlistModal();
      return;
    }

    this.store.dispatch(WishlistActions.allProductsCleared());
    this.closeClearWishlistModal();
  }

  // Check whether the product already exists in the cart
  isInCart(productId: string): boolean {
    return this.cartItems().some(
      (item) => item.product.id === productId,
    );
  }

  // Navigate to cart page
  goToCart(): void {
    this.router.navigate(['/cart']);
  }

  // Add product to cart
  addToCart(product: MangaProduct): void {
    if (product.stock <= 0) {
      this.message.set('This volume is currently out of stock.');
      return;
    }

    const existing =
      this.cartItems().find((item) => item.product.id === product.id)
        ?.quantity ?? 0;

    if (existing >= Math.min(MAX_PRODUCT_QUANTITY, product.stock)) {
      this.message.set(
        'This volume has reached its available cart limit.',
      );
      return;
    }

    this.store.dispatch(
      CartActions.addProductRequested({ product }),
    );
  }

  onCoverError(productId: string): void {
    this.failedCovers.update(
      (failed) => new Set([...failed, productId]),
    );
  }
}
