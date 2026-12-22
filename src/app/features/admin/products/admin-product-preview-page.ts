import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ProductsActions } from '../../products/state/products.actions';
import { selectProductsError, selectProductsStatus, selectProductById } from '../../products/state/products.selectors';
import { SagasActions } from '../../sagas/state/sagas.actions';
import { selectAllSagas } from '../../sagas/state/sagas.selectors';

@Component({
  selector: 'app-admin-product-preview-page',
  standalone: true,
  imports: [CurrencyPipe, RouterLink],
  template: `
    <section class="mx-auto w-full max-w-[980px]" aria-labelledby="admin-preview-title">
      <header class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 id="admin-preview-title" class="m-0 font-admin-heading text-2xl font-semibold text-admin-text">Product preview</h1>
        <div class="flex gap-2">
          <a class="preview-button" [routerLink]="returnTo()">Back to products</a>
          @if (product(); as item) { <a class="preview-button preview-button-primary" [routerLink]="['/admin/products', item.id, 'edit']">Edit product</a> }
        </div>
      </header>

      @if (product(); as item) {
        <article class="preview-panel">
          <div class="preview-cover">
            @if (item.coverImage) { <img [src]="item.coverImage" [alt]="item.title + ' cover'" /> }
            @else { <span aria-hidden="true">NAKAMA</span> }
          </div>
          <div class="min-w-0">
            <p class="mb-2 text-[10px] font-semibold uppercase tracking-[.14em] text-admin-accent">{{ item.series }} <span aria-hidden="true">·</span> {{ item.edition }}</p>
            <h2 class="m-0 font-admin-heading text-xl font-semibold text-admin-text">{{ item.title }}</h2>
            <p class="mt-2 text-xs leading-5 text-admin-muted">{{ item.description || 'No description has been added.' }}</p>
            <dl class="preview-details">
              <div><dt>Series</dt><dd>{{ item.series }}</dd></div>
              <div><dt>Saga</dt><dd>{{ sagaName() }}</dd></div>
              <div><dt>Volume</dt><dd>{{ item.volume }}</dd></div>
              <div><dt>Edition</dt><dd>{{ item.edition }}</dd></div>
              <div><dt>Original price</dt><dd>{{ item.originalPrice === null ? '—' : (item.originalPrice | currency:'INR':'symbol':'1.0-0':'en-IN') }}</dd></div>
              <div><dt>Discount</dt><dd>{{ item.discountPercent }}%</dd></div>
              <div><dt>Selling price</dt><dd>{{ item.price | currency:'INR':'symbol':'1.0-0':'en-IN' }}</dd></div>
              <div><dt>Stock quantity</dt><dd>{{ item.stock }}</dd></div>
              <div><dt>Visibility</dt><dd>{{ item.isListed === false ? 'Unlisted' : 'Listed' }}</dd></div>
            </dl>
          </div>
        </article>
      } @else if (status() === 'error') {
        <section class="preview-state" role="alert">
          <h2>Product preview could not be loaded</h2>
          <p>{{ error() || 'The product service is unavailable. Please try again.' }}</p>
          <button class="preview-button preview-button-primary" type="button" (click)="retry()">Retry</button>
          <a class="preview-button" [routerLink]="returnTo()">Back to products</a>
        </section>
      } @else if (status() === 'loaded') {
        <section class="preview-state" role="status">
          <h2>Product not found</h2>
          <p>This product is not in the current catalogue.</p>
          <a class="preview-button preview-button-primary" [routerLink]="returnTo()">Back to products</a>
        </section>
      } @else {
        <p class="preview-state" role="status">Loading product preview…</p>
      }
    </section>
  `,
  styles: [`
    :host{display:block;min-width:0}.preview-panel{display:grid;grid-template-columns:minmax(180px,280px) minmax(0,1fr);gap:24px;align-items:start;border:1px solid var(--admin-border);border-radius:12px;background:var(--admin-surface);padding:20px}.preview-cover{display:grid;aspect-ratio:2/3;place-items:center;overflow:hidden;border:1px solid var(--admin-border);border-radius:8px;background:var(--admin-elevated);color:var(--admin-muted);font-size:11px}.preview-cover img{width:100%;height:100%;object-fit:contain}.preview-details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:18px 0 0}.preview-details div{min-width:0;border-top:1px solid var(--admin-border);padding-top:8px}.preview-details dt{color:var(--admin-muted);font-size:10px}.preview-details dd{margin:3px 0 0;color:var(--admin-text);font-size:12px;font-weight:600;overflow-wrap:anywhere}.preview-state{border:1px solid var(--admin-border);border-radius:12px;background:var(--admin-surface);padding:20px;color:var(--admin-muted);font-size:12px}.preview-state h2{margin:0 0 8px;color:var(--admin-text);font-size:15px;font-weight:600}.preview-state p{margin:0 0 14px}.preview-button{display:inline-flex;min-height:34px;align-items:center;border:1px solid var(--admin-border);border-radius:7px;background:var(--admin-surface);padding:0 10px;color:var(--admin-text);font-size:10px;font-weight:600;text-decoration:none;cursor:pointer}.preview-button:hover{border-color:var(--admin-accent)}.preview-button-primary{border-color:var(--admin-accent);background:var(--admin-accent);color:var(--admin-background)}@media(max-width:639px){.preview-panel{grid-template-columns:1fr;padding:14px}.preview-cover{max-width:210px}.preview-details{gap:8px}}
  `],
})
export class AdminProductPreviewPage {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);
  private readonly productId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly product = toSignal(this.store.select(selectProductById(this.productId)), { initialValue: null });
  readonly status = toSignal(this.store.select(selectProductsStatus), { initialValue: 'idle' as const });
  readonly error = toSignal(this.store.select(selectProductsError), { initialValue: null });
  private readonly sagas = toSignal(this.store.select(selectAllSagas), { initialValue: [] });
  readonly sagaName = computed(() => {
    const product = this.product();
    if (!product) return '';
    return this.sagas().find((saga) => saga.id === product.sagaId || saga.slug === product.sagaSlug)?.name ?? product.sagaSlug;
  });
  readonly returnTo = signal('/admin/products');

  constructor() {
    this.returnTo.set(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnTo')));
    // Direct preview URLs and browser refreshes create a fresh feature state, so load both shared entities here.
    this.store.dispatch(ProductsActions.loadProducts());
    this.store.dispatch(SagasActions.loadSagas());
  }

  retry(): void {
    this.store.dispatch(ProductsActions.loadProducts());
    this.store.dispatch(SagasActions.loadSagas());
  }
}

function safeReturnUrl(value: string | null): string {
  return value === '/admin/products/unlisted' || value === '/admin/products?view=all' || value === '/admin/products?view=stock-alerts'
    ? value
    : '/admin/products';
}
