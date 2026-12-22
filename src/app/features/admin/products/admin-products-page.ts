import { CurrencyPipe } from '@angular/common';
import { AfterViewInit, Component, computed, DestroyRef, ElementRef, inject, OnInit, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { gsap } from 'gsap';
import { ConfirmModal } from '../../../shared/components/confirm-modal/confirm-modal';
import { NotificationService } from '../../../shared/notifications/notification.service';
import { classifyStock, LOW_STOCK_THRESHOLD } from '../../../core/utils/stock-classification';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import type { Saga } from '../../../core/interfaces/saga.interface';
import { AdminSelect, type AdminSelectOption } from '../shared/components/admin-select/admin-select';
import { AdminActionMenu, type AdminActionMenuItem } from '../shared/components/admin-action-menu/admin-action-menu';
import { sortProducts, type ProductSortKey } from './utils/product-sorting';
import { ProductsActions } from '../../products/state/products.actions';
import { selectAllProducts, selectListedProducts, selectProductCatalogueCounts, selectProductsError, selectProductsHasError, selectProductsResolved, selectStockAlertProducts, selectUnlistedProducts } from '../../products/state/products.selectors';
import { SagasActions } from '../../sagas/state/sagas.actions';
import { selectAllSagas } from '../../sagas/state/sagas.selectors';

type StockKey = 'all' | 'in-stock' | 'low' | 'out';
type CatalogueView = 'listed' | 'all' | 'stock-alerts';
interface ListingConfirmation { ids: string[]; isListed: boolean; title: string; message: string; }

@Component({
  selector: 'app-admin-products-page', standalone: true,
  imports: [CurrencyPipe, RouterLink, ConfirmModal, AdminSelect, AdminActionMenu],
  templateUrl: './admin-products-page.html', styleUrl: './admin-products-page.css',
})
export class AdminProductsPage implements OnInit, AfterViewInit {
  @ViewChild('pageRoot', { static: true }) pageRoot!: ElementRef<HTMLElement>;
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifications = inject(NotificationService);
  private animationContext?: gsap.Context;
  private routeView = signal<CatalogueView>('listed');
  private readonly queryState = signal('');

  readonly isUnlisted = toSignal(this.route.data, { initialValue: {} as Record<string, unknown> });
  readonly allProducts = toSignal(this.store.select(selectAllProducts), { initialValue: [] as MangaProduct[] });
  readonly products = this.allProducts;
  readonly listedProducts = toSignal(this.store.select(selectListedProducts), { initialValue: [] as MangaProduct[] });
  readonly unlistedProducts = toSignal(this.store.select(selectUnlistedProducts), { initialValue: [] as MangaProduct[] });
  readonly stockAlertProducts = toSignal(this.store.select(selectStockAlertProducts), { initialValue: [] as MangaProduct[] });
  readonly sagas = toSignal(this.store.select(selectAllSagas), { initialValue: [] as Saga[] });
  readonly counts = toSignal(this.store.select(selectProductCatalogueCounts), { initialValue: { total: 0, listed: 0, unlisted: 0, stockAlerts: 0 } });
  readonly resolved = toSignal(this.store.select(selectProductsResolved), { initialValue: false });
  readonly loadFailed = toSignal(this.store.select(selectProductsHasError), { initialValue: false });
  readonly loadError = toSignal(this.store.select(selectProductsError), { initialValue: null as string | null });
  readonly query = signal('');
  readonly sagaFilter = signal('all');
  readonly stockFilter = signal<StockKey>('all');
  readonly sort = signal<ProductSortKey>('newest');
  readonly page = signal(1);
  readonly pageSize = signal(8);
  readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  readonly coverErrors = signal<ReadonlySet<string>>(new Set());
  readonly confirmation = signal<ListingConfirmation | null>(null);
  readonly view = computed(() => this.isUnlisted()['unlisted'] === true ? 'listed' : this.routeView());
  readonly pageSizeOptions: readonly AdminSelectOption[] = [{ value: '8', label: '8 per page' }, { value: '12', label: '12 per page' }, { value: '24', label: '24 per page' }];
  readonly sortOptions: readonly AdminSelectOption[] = [
    { value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' },
    { value: 'volume-asc', label: 'Volume: 1 → Last' }, { value: 'volume-desc', label: 'Volume: Last → 1' },
    { value: 'original-asc', label: 'Original price: low to high' }, { value: 'original-desc', label: 'Original price: high to low' },
    { value: 'discounted-asc', label: 'Discounted price: low to high' }, { value: 'discounted-desc', label: 'Discounted price: high to low' },
    { value: 'stock-asc', label: 'Stock: low to high' }, { value: 'stock-desc', label: 'Stock: high to low' },
  ];
  readonly stockOptions: readonly AdminSelectOption[] = [{ value: 'all', label: 'All stock' }, { value: 'in-stock', label: `In stock (>${LOW_STOCK_THRESHOLD})` }, { value: 'low', label: `Low stock (1–${LOW_STOCK_THRESHOLD})` }, { value: 'out', label: 'Out of stock' }];
  readonly sagaOptions = computed<readonly AdminSelectOption[]>(() => [{ value: 'all', label: 'All sagas' }, ...this.sagas().map((saga) => ({ value: saga.id, label: saga.name }))]);
  readonly sourceProducts = computed(() => {
    if (this.isUnlisted()['unlisted'] === true) return this.unlistedProducts();
    if (this.view() === 'stock-alerts') return this.stockAlertProducts();
    if (this.view() === 'all') return this.allProducts();
    return this.listedProducts();
  });
  readonly filteredProducts = computed(() => {
    const term = this.query().trim().toLocaleLowerCase();
    const matches = this.sourceProducts().filter((product) => {
      const saga = this.sagaName(product);
      const queryMatch = !term || `${product.title} ${product.series} ${saga}`.toLocaleLowerCase().includes(term);
      const sagaMatch = this.sagaFilter() === 'all' || product.sagaId === this.sagaFilter() || product.sagaSlug === this.sagaFilter();
      const stock = classifyStock(product.stock);
      const stockMatch = this.view() === 'stock-alerts' || this.stockFilter() === 'all' ||
        (this.stockFilter() === 'in-stock' && stock === 'in-stock') || (this.stockFilter() === 'low' && stock === 'low-stock') || (this.stockFilter() === 'out' && stock === 'out-of-stock');
      return queryMatch && sagaMatch && stockMatch && (this.view() !== 'stock-alerts' || stock !== 'in-stock');
    });
    return sortProducts(matches, this.sort(), this.view() === 'stock-alerts');
  });
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filteredProducts().length / this.pageSize())));
  readonly visibleProducts = computed(() => this.filteredProducts().slice((this.page() - 1) * this.pageSize(), this.page() * this.pageSize()));
  readonly hasQuery = computed(() => !!this.query().trim() || this.sagaFilter() !== 'all' || (this.view() !== 'stock-alerts' && this.stockFilter() !== 'all'));
  readonly pageAllSelected = computed(() => this.visibleProducts().length > 0 && this.visibleProducts().every((product) => this.selectedIds().has(product.id)));
  readonly selectedListedCount = computed(() => this.allProducts().filter((product) => this.selectedIds().has(product.id) && product.isListed !== false).length);
  readonly selectedUnlistedCount = computed(() => this.allProducts().filter((product) => this.selectedIds().has(product.id) && product.isListed === false).length);

  ngOnInit(): void {
    this.store.dispatch(ProductsActions.loadProducts());
    this.store.dispatch(SagasActions.loadSagas());
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.resetTableState());
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const requested = params.get('view');
      this.routeView.set(requested === 'all' || requested === 'stock-alerts' ? requested : 'listed');
      this.resetTableState();
    });
    this.actions$.pipe(ofType(ProductsActions.productListingsChanged), takeUntilDestroyed(this.destroyRef)).subscribe(({ products }) => {
      this.selectedIds.set(new Set()); this.page.set(1);
      this.notifications.show('success', `${products.length === 1 ? 'Product' : `${products.length} products`} ${products[0]?.isListed === false ? 'unlisted' : 'relisted'} successfully.`);
    });
    this.actions$.pipe(ofType(ProductsActions.productListingsPartiallyChanged), takeUntilDestroyed(this.destroyRef)).subscribe(({ products, failedProductIds }) => {
      this.selectedIds.set(new Set(failedProductIds));
      this.notifications.show('warning', `${products.length} product${products.length === 1 ? '' : 's'} updated; ${failedProductIds.length} could not be saved. Failed rows remain selected for retry.`);
    });
    this.actions$.pipe(ofType(ProductsActions.productListingChangeFailed), takeUntilDestroyed(this.destroyRef)).subscribe(({ message }) => this.notifications.show('error', message));
  }
  ngAfterViewInit(): void {
    this.animationContext = gsap.context(() => {
      const media = gsap.matchMedia();
      media.add('(prefers-reduced-motion: no-preference)', () => gsap.from(this.pageRoot.nativeElement.querySelectorAll('[data-product-entry]'), { autoAlpha: 0, y: 8, duration: 0.34, stagger: 0.035, ease: 'power2.out', clearProps: 'all' }));
      this.destroyRef.onDestroy(() => media.revert());
    }, this.pageRoot.nativeElement);
    this.destroyRef.onDestroy(() => this.animationContext?.revert());
  }
  sagaName(product: MangaProduct): string { return this.sagas().find((saga) => saga.id === product.sagaId || saga.slug === product.sagaSlug)?.name ?? product.series; }
  stockTone(stock: number): ReturnType<typeof classifyStock> { return classifyStock(stock); }
  stockLabel(stock: number): string { const tone = classifyStock(stock); return tone === 'out-of-stock' ? 'OUT OF STOCK' : tone === 'low-stock' ? stock === 1 ? '1 UNIT LEFT' : `${stock} UNITS LEFT` : `${stock} UNITS`; }
  rowActionsFor(product: MangaProduct): readonly AdminActionMenuItem[] {
    return this.isUnlisted()['unlisted'] === true || product.isListed === false
      ? [{ id: 'view', label: 'View preview' }, { id: 'edit', label: 'Edit product' }, { id: 'relist', label: 'Relist product' }]
      : [{ id: 'view', label: 'View product' }, { id: 'edit', label: 'Edit product' }, { id: 'unlist', label: 'Unlist product', destructive: true }];
  }
  chooseView(view: CatalogueView): void { this.resetTableState(); void this.router.navigate(['/admin/products'], { queryParams: view === 'listed' ? {} : { view }, replaceUrl: false }); }
  openUnlisted(): void { this.resetTableState(); void this.router.navigate(['/admin/products/unlisted']); }
  onFilterChange(): void { this.page.set(1); this.selectedIds.set(new Set()); }
  setQuery(value: string): void { this.query.set(value); this.onFilterChange(); }
  setSaga(value: string): void { this.sagaFilter.set(value); this.onFilterChange(); }
  setStock(value: string): void { this.stockFilter.set(value as StockKey); this.onFilterChange(); }
  setSort(value: string): void { this.sort.set(value as ProductSortKey); this.onFilterChange(); }
  setPageSize(value: string): void { this.pageSize.set(Number(value)); this.onFilterChange(); }
  toggleSelected(id: string, checked: boolean): void { this.selectedIds.update((current) => { const next = new Set(current); checked ? next.add(id) : next.delete(id); return next; }); }
  togglePageSelection(checked: boolean): void { this.selectedIds.update((current) => { const next = new Set(current); this.visibleProducts().forEach((product) => checked ? next.add(product.id) : next.delete(product.id)); return next; }); }
  askForListingChange(product: MangaProduct): void {
    const isListed = product.isListed === false;
    this.confirmation.set({ ids: [product.id], isListed, title: isListed ? 'Relist product?' : 'Unlist product?', message: isListed ? 'This manga will return to the customer catalogue.' : 'This manga will be hidden from the customer catalogue. The product record and its order history will remain.' });
  }
  askForBulkChange(isListed: boolean): void {
    const ids = this.allProducts().filter((product) => this.selectedIds().has(product.id) && (product.isListed !== false) !== isListed).map((product) => product.id);
    if (!ids.length) return;
    this.confirmation.set({ ids, isListed, title: `${isListed ? 'Relist' : 'Unlist'} ${ids.length} selected product${ids.length === 1 ? '' : 's'}?`, message: `${ids.length} eligible product${ids.length === 1 ? '' : 's'} will be ${isListed ? 'restored to' : 'removed from'} the customer catalogue. No records will be deleted.` });
  }
  confirmListingChange(): void { const request = this.confirmation(); if (!request) return; this.confirmation.set(null); this.store.dispatch(ProductsActions.productListingChangeRequested({ productIds: request.ids, isListed: request.isListed })); }
  handleRowAction(action: string, product: MangaProduct): void {
    if (action === 'view') {
      this.openPreview(product.id);
    }
    else if (action === 'edit') void this.router.navigate(['/admin/products', product.id, 'edit']);
    else this.askForListingChange(product);
  }
  retry(): void { this.store.dispatch(ProductsActions.loadProducts()); }
  onCoverError(productId: string): void { this.coverErrors.update((failed) => new Set([...failed, productId])); }
  previousPage(): void { this.page.update((value) => Math.max(1, value - 1)); }
  nextPage(): void { this.page.update((value) => Math.min(this.pageCount(), value + 1)); }
  openPreview(productId: string): void {
    void this.router.navigate(['/admin/products/preview', productId], { queryParams: { returnTo: this.previewReturnTo() } });
  }
  previewReturnTo(): string {
    if (this.isUnlisted()['unlisted'] === true) return '/admin/products/unlisted';
    return this.view() === 'all' || this.view() === 'stock-alerts'
      ? `/admin/products?view=${this.view()}`
      : '/admin/products';
  }
  private resetTableState(): void { this.query.set(''); this.sagaFilter.set('all'); this.stockFilter.set('all'); this.sort.set('newest'); this.page.set(1); this.selectedIds.set(new Set()); }
}
