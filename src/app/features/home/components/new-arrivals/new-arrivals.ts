import {
  AfterViewInit,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { StockStatusPipe } from '../../../../core/pipes/stock-status.pipe';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type { AuthModalIntent } from '../../../../core/interfaces/auth-modal-intent.interface';
import { CheckoutService } from '../../../../core/services/checkout.service';
import { AuthService } from '../../../../core/services/auth.service';
import type { Saga } from '../../../../core/interfaces/saga.interface';
import { ProductsActions } from '../../../products/state/products.actions';
import {
  selectListedProducts,
  selectProductsHasError,
  selectProductsLoading,
} from '../../../products/state/products.selectors';
import { SagasActions } from '../../../sagas/state/sagas.actions';
import { selectAllSagas, selectSagasResolved } from '../../../sagas/state/sagas.selectors';
import { CartActions } from '../../../cart/state/cart.actions';
import { MAX_PRODUCT_QUANTITY } from '../../../cart/state/cart.reducer';
import { selectAllCartItems, selectCartNotice } from '../../../cart/state/cart.selectors';
import { WishlistActions } from '../../../wishlist/state/wishlist.actions';
import { selectAllWishlistProductIds } from '../../../wishlist/state/wishlist.selectors';
import { NotificationService } from '../../../../shared/notifications/notification.service';

type ProductSortOrder = 'newest' | 'price-asc' | 'price-desc' | 'volume-asc';
type StockFilter = 'all' | 'in-stock' | 'out-of-stock';

@Component({
  imports: [CurrencyPipe, RouterLink, StockStatusPipe],
  selector: 'app-new-arrivals',
  styleUrl: './new-arrivals.css',
  templateUrl: './new-arrivals.html',
})
export class NewArrivals implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('arrivalsSection', { static: true })
  arrivalsSection!: ElementRef<HTMLElement>;

  private readonly store = inject(Store);

  readonly products = toSignal(this.store.select(selectListedProducts), {
    initialValue: [] as MangaProduct[],
  });

  readonly catalogueMode = input(false);

  readonly sagaRecords = toSignal(this.store.select(selectAllSagas), {
    initialValue: [] as Saga[],
  });

  readonly sagaDataReady = toSignal(this.store.select(selectSagasResolved), {
    initialValue: false,
  });

  readonly cartItems = toSignal(this.store.select(selectAllCartItems), { initialValue: [] });

  readonly wishlistProductIds = toSignal(this.store.select(selectAllWishlistProductIds), {
    initialValue: [],
  });

  readonly cartNotice = toSignal(this.store.select(selectCartNotice), { initialValue: null });

  readonly searchTerm = signal('');
  readonly sortOrder = signal<ProductSortOrder>('newest');
  readonly stockFilter = signal<StockFilter>('all');

  // Pagination
  readonly pageSize = 10;
  readonly currentPage = signal(1);

  readonly filteredProducts = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const stockFilter = this.stockFilter();
    const sagas = this.sagaRecords();

    const matching = this.products().filter((product) => {
      const stockMatches =
        stockFilter === 'all' ||
        (stockFilter === 'in-stock' && product.stock > 0) ||
        (stockFilter === 'out-of-stock' && product.stock === 0);

      if (!stockMatches) return false;
      if (!query) return true;

      const sagaName =
        sagas.find((saga) => saga.id === product.sagaId || saga.slug === product.sagaSlug)?.name ??
        '';

      return [product.title, product.series, String(product.volume), sagaName].some((value) =>
        value.toLowerCase().includes(query),
      );
    });

    return matching.sort((first, second) => {
      switch (this.sortOrder()) {
        case 'price-asc':
          return first.price - second.price;

        case 'price-desc':
          return second.price - first.price;

        case 'volume-asc':
          return first.volume - second.volume;

        case 'newest':
          return second.volume - first.volume;
      }
    });
  });

  readonly totalPages = computed(() => Math.ceil(this.filteredProducts().length / this.pageSize));

  readonly pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, index) => index + 1),
  );

  readonly visibleProducts = computed(() => {
    const products = this.filteredProducts();

    // Homepage: display only five products.
    if (!this.catalogueMode()) {
      return products.slice(0, 5);
    }

    // Catalogue: display products for the selected page.
    const startIndex = (this.currentPage() - 1) * this.pageSize;

    return products.slice(startIndex, startIndex + this.pageSize);
  });

  readonly loading = toSignal(this.store.select(selectProductsLoading), { initialValue: true });

  readonly error = toSignal(this.store.select(selectProductsHasError), { initialValue: false });

  readonly failedCoverImages = signal<ReadonlySet<string>>(new Set());
  readonly toastMessage = signal('');
  readonly pulseTarget = signal('');
  readonly addingToCart = signal<ReadonlySet<string>>(new Set());

  readonly pendingIntentProduct = signal<{
    intent: AuthModalIntent;
    product: MangaProduct;
  } | null>(null);

  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly checkoutService = inject(CheckoutService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private animationContext?: gsap.Context;
  private motionQuery?: gsap.MatchMedia;

  private viewInitialized = false;
  private animationsInitialized = false;
  private destroyed = false;

  private toastTimeout?: number;
  private pulseTimeout?: number;
  private pulseFrame?: number;

  private readonly cartTransitionTimers = new Map<string, number>();
  private readonly coverClickTimers = new Map<string, number>();

  private readonly pendingIntentEffect = effect(() => {
    const user = this.authService.currentUser();
    const intent = this.authService.pendingAuthIntent();

    const product = intent
      ? this.products().find((item) => item.id === intent.productId)
      : undefined;

    if (!user || !intent || !product) return;

    this.pendingIntentProduct.set({ intent, product });
  });

  private readonly animationReadinessEffect = effect(() => {
    if (this.loading() || !this.viewInitialized || this.destroyed) return;

    requestAnimationFrame(() => this.initializeAnimations());
  });

  ngOnInit(): void {
    this.loadProducts();
    this.loadSagas();
  }

  // --------------------------------------------------
  // Search, Sorting and Stock Filters
  // --------------------------------------------------

  setSearchTerm(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLInputElement) {
      this.searchTerm.set(target.value);
      this.currentPage.set(1);
    }
  }

  clearSearch(): void {
    this.searchTerm.set('');
    this.currentPage.set(1);
  }

  setSortOrder(event: Event): void {
    const target = event.target;
    const value = target instanceof HTMLSelectElement ? target.value : 'newest';

    if (value === 'price-asc' || value === 'price-desc' || value === 'volume-asc') {
      this.sortOrder.set(value);
    } else {
      this.sortOrder.set('newest');
    }

    this.currentPage.set(1);
  }

  setStockFilter(event: Event): void {
    const target = event.target;
    const value = target instanceof HTMLSelectElement ? target.value : 'all';

    this.stockFilter.set(value === 'in-stock' || value === 'out-of-stock' ? value : 'all');

    this.currentPage.set(1);
  }

  clearCatalogueFilters(): void {
    this.searchTerm.set('');
    this.stockFilter.set('all');
    this.sortOrder.set('newest');
    this.currentPage.set(1);
  }

  // --------------------------------------------------
  // Pagination
  // --------------------------------------------------

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.currentPage()) {
      return;
    }

    this.currentPage.set(page);

    requestAnimationFrame(() => {
      if (this.destroyed) return;

      this.arrivalsSection.nativeElement.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });

      ScrollTrigger.refresh();
    });
  }

  previousPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }

  // --------------------------------------------------
  // Saga Information
  // --------------------------------------------------

  sagaForProduct(product: MangaProduct): Saga | undefined {
    return this.sagaRecords().find(
      (saga) => saga.id === product.sagaId || saga.slug === product.sagaSlug,
    );
  }

  private loadSagas(): void {
    this.store.dispatch(SagasActions.loadSagas());
  }

  // --------------------------------------------------
  // Product Loading
  // --------------------------------------------------

  loadProducts(): void {
    this.motionQuery?.revert();
    this.animationContext?.revert();

    this.motionQuery = undefined;
    this.animationContext = undefined;

    this.animationsInitialized = false;

    this.failedCoverImages.set(new Set());
    this.currentPage.set(1);

    this.store.dispatch(ProductsActions.loadProducts());
  }

  onCoverImageError(productId: string): void {
    this.failedCoverImages.update((failed) => new Set([...failed, productId]));
  }

  // --------------------------------------------------
  // Cart
  // --------------------------------------------------

  addToCart(product: MangaProduct, event?: Event): void {
    if (!this.authService.isAuthenticated()) {
      this.openAuthPrompt(product, 'add-to-cart', event);
      return;
    }

    if (this.addingToCart().has(product.id)) return;

    if (product.stock <= 0) {
      this.showToast(`${product.title} is out of stock.`);
      return;
    }

    this.addingToCart.update((items) => new Set([...items, product.id]));

    const quantityBefore = this.cartQuantity(product.id);

    this.store.dispatch(CartActions.addProductRequested({ product }));

    const quantity = this.cartQuantity(product.id);

    if (quantity === quantityBefore) {
      this.addingToCart.update((items) => {
        const next = new Set(items);
        next.delete(product.id);
        return next;
      });

      this.showToast(
        this.cartNotice() === 'quantity-limited'
          ? `Maximum ${MAX_PRODUCT_QUANTITY} units allowed per product or available stock reached.`
          : 'We could not add this item. Please try again.',
      );

      return;
    }

    this.triggerPulse('cart', product.id);
    this.store.dispatch(CartActions.noticeCleared());

    const timer = window.setTimeout(() => {
      this.addingToCart.update((items) => {
        const next = new Set(items);
        next.delete(product.id);
        return next;
      });

      this.cartTransitionTimers.delete(product.id);
    }, 420);

    this.cartTransitionTimers.set(product.id, timer);
  }

  cartButtonLabel(productId: string): string {
    if (this.addingToCart().has(productId)) return 'ADDING...';

    return this.cartQuantity(productId) > 0 ? 'GO TO CART' : 'ADD TO CART';
  }

  cartButtonAriaLabel(product: MangaProduct): string {
    if (this.addingToCart().has(product.id)) {
      return `Adding ${product.title} to cart`;
    }

    if (this.cartQuantity(product.id) > 0) {
      return `Go to cart with ${product.title}`;
    }

    if (product.stock <= 0) {
      return `${product.title} is out of stock`;
    }

    return `Add ${product.title} to cart`;
  }

  handleCartAction(product: MangaProduct, event?: Event): void {
    if (product.stock <= 0) {
      this.notificationService.show('error', `${product.title} is out of stock.`);
      return;
    }

    if (!this.authService.isAuthenticated()) {
      this.openAuthPrompt(
        product,
        this.cartQuantity(product.id) > 0 ? 'go-to-cart' : 'add-to-cart',
        event,
      );
      return;
    }

    if (this.addingToCart().has(product.id)) return;

    if (this.cartQuantity(product.id) > 0) {
      void this.router.navigateByUrl('/cart');
      return;
    }

    this.addToCart(product, event);
  }

  cartQuantity(productId: string): number {
    return this.cartItems().find((item) => item.product.id === productId)?.quantity ?? 0;
  }

  // --------------------------------------------------
  // Wishlist
  // --------------------------------------------------

  handleCoverClick(product: MangaProduct, event: MouseEvent): void {
  event.preventDefault();

  if (this.coverClickTimers.has(product.id)) return;

  const timer = window.setTimeout(() => {
    this.coverClickTimers.delete(product.id);
    void this.router.navigate(['/products', product.id]);
  }, 250);

  this.coverClickTimers.set(product.id, timer);
}

handleCoverDoubleClick(product: MangaProduct, event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();

  const timer = this.coverClickTimers.get(product.id);

  if (timer !== undefined) {
    window.clearTimeout(timer);
    this.coverClickTimers.delete(product.id);
  }

  this.toggleWishlist(product, event);
}

isWishlisted(productId: string): boolean {
  return this.wishlistProductIds().includes(productId);
}

toggleWishlist(product: MangaProduct, event?: Event): void {
  if (!this.authService.isAuthenticated()) {
    const trigger = event?.currentTarget;

    this.authService.openAuthModal(
      trigger instanceof HTMLElement ? trigger : undefined
    );

    return;
  }

  if (!this.isWishlisted(product.id)) {
    this.store.dispatch(
      WishlistActions.productToggled({ productId: product.id })
    );
  }

  // Always play the heart animation.
  this.triggerPulse('wishlist', product.id);
}


  // --------------------------------------------------
  // Buy Now
  // --------------------------------------------------

  buyNow(product: MangaProduct, event?: Event): void {
    if (product.stock <= 0) {
      this.notificationService.show('error', `${product.title} is out of stock.`);
      return;
    }

    if (!this.authService.isAuthenticated()) {
      this.openAuthPrompt(product, 'buy-now', event);
      return;
    }

    this.triggerPulse('buy', product.id);

    this.checkoutService
      .beginCheckout(product.id, 1)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => this.notificationService.show('success', result.message));
  }

  // --------------------------------------------------
  // Lifecycle
  // --------------------------------------------------

  ngAfterViewInit(): void {
    this.viewInitialized = true;
    this.initializeAnimations();
  }

ngOnDestroy(): void {
  this.destroyed = true;

  if (this.toastTimeout !== undefined) {
    window.clearTimeout(this.toastTimeout);
  }

  if (this.pulseTimeout !== undefined) {
    window.clearTimeout(this.pulseTimeout);
  }

  if (this.pulseFrame !== undefined) {
    cancelAnimationFrame(this.pulseFrame);
  }

  this.cartTransitionTimers.forEach((timer) => window.clearTimeout(timer));
  this.cartTransitionTimers.clear();

  // Clear pending cover click timers
  this.coverClickTimers.forEach((timer) => window.clearTimeout(timer));
  this.coverClickTimers.clear();

  this.motionQuery?.revert();
  this.animationContext?.revert();

  this.animationReadinessEffect.destroy();
}

  // --------------------------------------------------
  // Pending Authentication Intent
  // --------------------------------------------------

  continuePendingIntent(): void {
    const pending = this.pendingIntentProduct();

    if (!pending || !this.authService.isAuthenticated()) return;

    this.pendingIntentProduct.set(null);
    this.authService.clearPendingAuthIntent();

    switch (pending.intent.action) {
      case 'add-to-cart':
        this.addToCart(pending.product);
        break;

      case 'go-to-cart':
        void this.router.navigateByUrl('/cart');
        break;

      case 'buy-now':
        this.buyNow(pending.product);
        break;
    }
  }

  // --------------------------------------------------
  // Toast
  // --------------------------------------------------

  private showToast(message: string): void {
    this.toastMessage.set(message);

    if (this.toastTimeout !== undefined) {
      window.clearTimeout(this.toastTimeout);
    }

    this.toastTimeout = window.setTimeout(() => {
      this.toastMessage.set('');
      this.toastTimeout = undefined;
    }, 2600);
  }

  // --------------------------------------------------
  // Authentication Prompt
  // --------------------------------------------------

  private openAuthPrompt(
    product: MangaProduct,
    action: AuthModalIntent['action'],
    event?: Event,
  ): void {
    const trigger = event?.currentTarget;

    this.authService.openAuthModal(trigger instanceof HTMLElement ? trigger : undefined, {
      action,
      productId: product.id,
      productTitle: product.title,
    });
  }

  // --------------------------------------------------
  // Button Animation
  // --------------------------------------------------



private triggerPulse(action: 'cart' | 'wishlist' | 'buy', productId: string): void {
  this.pulseTarget.set('');

  if (this.pulseTimeout !== undefined) {
    window.clearTimeout(this.pulseTimeout);
  }

  if (this.pulseFrame !== undefined) {
    cancelAnimationFrame(this.pulseFrame);
  }

  this.pulseFrame = requestAnimationFrame(() => {
    this.pulseFrame = undefined;

    this.pulseTarget.set(`${action}:${productId}`);

    this.pulseTimeout = window.setTimeout(() => {
      this.pulseTarget.set('');
      this.pulseTimeout = undefined;
    }, 850);
  });
}



  // --------------------------------------------------
  // GSAP Animations
  // --------------------------------------------------

  private initializeAnimations(): void {
    if (this.destroyed || !this.viewInitialized || this.loading() || this.animationsInitialized) {
      return;
    }

    const section = this.arrivalsSection.nativeElement;

    gsap.registerPlugin(ScrollTrigger);

    this.animationContext = gsap.context(() => {
      this.motionQuery = gsap.matchMedia();

      this.motionQuery.add('(prefers-reduced-motion: no-preference)', () => {
        const eyebrow = section.querySelector<HTMLElement>('[data-arrivals-eyebrow]');

        const heading = section.querySelector<HTMLElement>('[data-arrivals-title]');

        const viewAll = section.querySelector<HTMLElement>('[data-arrivals-view-all]');

        const viewport = section.querySelector<HTMLElement>('[data-arrivals-viewport]');

        const track = section.querySelector<HTMLElement>('[data-arrivals-track]');

        const cards = Array.from(section.querySelectorAll<HTMLElement>('[data-arrivals-card]'));

        const cardReveals = cards
          .map((card) => card.querySelector<HTMLElement>('[data-arrivals-reveal]'))
          .filter((card): card is HTMLElement => card !== null);

        const headingEntrance = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top 82%',
            once: true,
          },
        });

        if (eyebrow) {
          headingEntrance.from(eyebrow, {
            autoAlpha: 0,
            y: 10,
            duration: 0.42,
            ease: 'power2.out',
          });
        }

        if (heading) {
          headingEntrance.from(
            heading,
            {
              autoAlpha: 0,
              y: 12,
              duration: 0.5,
              ease: 'power2.out',
            },
            '-=0.24',
          );
        }

        if (viewAll) {
          gsap.from(viewAll, {
            autoAlpha: 0,
            y: 8,
            duration: 0.38,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: viewAll,
              start: 'top 94%',
              once: true,
            },
          });
        }

        const desktopMotion = gsap.matchMedia();

        desktopMotion.add('(min-width: 1024px)', () => {
          if (this.catalogueMode()) {
            if (cardReveals.length) {
              gsap.from(cardReveals, {
                autoAlpha: 0,
                y: 12,
                duration: 0.5,
                stagger: 0.04,
                ease: 'power2.out',
                scrollTrigger: {
                  trigger: section,
                  start: 'top 82%',
                  once: true,
                },
              });
            }

            return;
          }

          if (!viewport || !track || cards.length < 2) return;

          const travel = (): number => Math.max(0, track.scrollWidth - viewport.clientWidth);

          if (travel() <= 0) return;

          const settleProgress = 0.06;
          const settleMarker = { progress: 0 };

          const horizontal = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: section,
              start: 'top top+=40',
              end: () => `+=${travel() * (1 + settleProgress)}`,
              pin: section,
              pinSpacing: true,
              scrub: 0.8,
              invalidateOnRefresh: true,
              anticipatePin: 1,
            },
          });

          // Hold the complete collection briefly as the pin engages.
          horizontal.to(settleMarker, {
            progress: 1,
            duration: settleProgress,
          });

          // Map the remaining vertical travel to the track width.
          horizontal.to(track, {
            x: () => -travel(),
            duration: 1,
          });
        });

        // Tablet and mobile use native horizontal scrolling.
        desktopMotion.add('(max-width: 1023px)', () => {
          if (this.catalogueMode() && cardReveals.length) {
            gsap.from(cardReveals, {
              autoAlpha: 0,
              y: 8,
              duration: 0.42,
              stagger: 0.055,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: section,
                start: 'top 82%',
                once: true,
              },
            });
          }
        });

        return () => desktopMotion.revert();
      });
    }, section);

    this.animationsInitialized = true;

    requestAnimationFrame(() => {
      if (this.destroyed) return;

      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    });
  }
}
