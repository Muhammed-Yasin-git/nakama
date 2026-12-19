import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import type { Dictionary } from '@ngrx/entity';
import { toSignal } from '@angular/core/rxjs-interop';

import type { CartItem } from '../../../../core/interfaces/cart-item.interface';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import { StockStatusPipe } from '../../../../core/pipes/stock-status.pipe';

import { Navbar } from '../../../../shared/components/navbar/navbar';
import { Footer } from '../../../../shared/components/footer/footer';
import { ConfirmModal } from '../../../../shared/components/confirm-modal/confirm-modal';

import { ProductsActions } from '../../../products/state/products.actions';
import { selectProductEntities } from '../../../products/state/products.selectors';

import { CartActions } from '../../state/cart.actions';
import { MAX_PRODUCT_QUANTITY } from '../../state/cart.reducer';
import {
  selectAllCartItems,
  CART_DELIVERY_CHARGE,
  selectCartItemCount,
  selectCartNotice,
  selectCartPersistenceAvailable,
} from '../../state/cart.selectors';

import { CheckoutActions } from '../../../checkout/state/checkout.actions';

interface CartDisplayItem extends CartItem {
  currentProduct: MangaProduct;
}

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CurrencyPipe, RouterLink, StockStatusPipe, Navbar, Footer, ConfirmModal],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.css',
})
export class CartPage implements OnInit {
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  private readonly cartItems = toSignal(this.store.select(selectAllCartItems), {
    initialValue: [] as CartItem[],
  });

  private readonly productEntities = toSignal(this.store.select(selectProductEntities), {
    initialValue: {} as Dictionary<MangaProduct>,
  });

  readonly items = computed<CartDisplayItem[]>(() =>
    this.cartItems().map((item) => ({
      ...item,
      currentProduct: this.productEntities()[item.product.id] ?? item.product,
    })),
  );

  readonly itemCount = toSignal(this.store.select(selectCartItemCount), { initialValue: 0 });

  readonly subtotal = computed(() =>
    this.items().reduce(
      (sum, item) =>
        sum + (item.currentProduct.originalPrice ?? item.currentProduct.price) * item.quantity,
      0,
    ),
  );

  readonly discountTotal = computed(() =>
    this.items().reduce(
      (sum, item) =>
        sum +
        Math.max(
          0,
          (item.currentProduct.originalPrice ?? item.currentProduct.price) -
            item.currentProduct.price,
        ) *
          item.quantity,
      0,
    ),
  );

  readonly total = computed(() => this.subtotal() - this.discountTotal() + this.deliveryCharge);

  readonly deliveryCharge = CART_DELIVERY_CHARGE;

  readonly notice = toSignal(this.store.select(selectCartNotice), { initialValue: null });

  readonly persistenceAvailable = toSignal(this.store.select(selectCartPersistenceAvailable), {
    initialValue: true,
  });

  // Clear cart confirmation modal
  readonly clearCartModalOpen = signal(false);

  ngOnInit(): void {
    this.store.dispatch(ProductsActions.loadProducts());
  }

  decrement(item: CartDisplayItem): void {
    if (item.quantity <= 1) return;

    this.store.dispatch(
      CartActions.quantityChanged({
        productId: item.currentProduct.id,
        quantity: item.quantity - 1,
        currentStock: item.currentProduct.stock,
      }),
    );
  }

  increment(item: CartDisplayItem): void {
    const maximum = Math.min(MAX_PRODUCT_QUANTITY, item.currentProduct.stock);

    if (item.quantity >= maximum) return;

    this.store.dispatch(
      CartActions.quantityChanged({
        productId: item.currentProduct.id,
        quantity: item.quantity + 1,
        currentStock: item.currentProduct.stock,
      }),
    );
  }

  remove(productId: string): void {
    this.store.dispatch(CartActions.itemRemoved({ productId }));
  }

  proceedToCheckout(): void {
    this.store.dispatch(CheckoutActions.cartCheckoutStarted());

    void this.router
      .navigateByUrl('/checkout')
      .then((navigated) => {
        if (!navigated) {
          this.store.dispatch(CheckoutActions.checkoutLeft());
        }
      })
      .catch(() => {
        this.store.dispatch(CheckoutActions.checkoutLeft());
      });
  }

  openClearCartModal(): void {
    if (!this.items().length) return;

    this.clearCartModalOpen.set(true);
  }

  closeClearCartModal(): void {
    this.clearCartModalOpen.set(false);
  }

  confirmClearCart(): void {
    if (!this.items().length) {
      this.closeClearCartModal();
      return;
    }

    this.store.dispatch(CartActions.cartCleared());
    this.closeClearCartModal();
  }

  maximumFor(item: CartDisplayItem): number {
    return Math.min(MAX_PRODUCT_QUANTITY, item.currentProduct.stock);
  }
}
