import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { filter, take } from 'rxjs';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import type { Saga } from '../../../core/interfaces/saga.interface';
import { CloudinaryService, validateImageFile } from '../../../core/services/cloudinary.service';
import type { CloudinaryImageReference } from '../../../core/interfaces/cloudinary-upload.interface';
import { calculateDiscountedPrice } from './utils/product-pricing';
import { productSagaAssociation } from './utils/product-associations';
import { productCreatedAt } from './utils/product-created-at';
import { AdminSelect, type AdminSelectOption } from '../shared/components/admin-select/admin-select';
import { NotificationService } from '../../../shared/notifications/notification.service';
import { ProductsActions } from '../../products/state/products.actions';
import { selectProductById } from '../../products/state/products.selectors';
import { SagasActions } from '../../sagas/state/sagas.actions';
import { selectAllSagas } from '../../sagas/state/sagas.selectors';

type ImageMode = 'upload' | 'import';

@Component({
  selector: 'app-admin-product-editor-page', standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, DecimalPipe, AdminSelect],
  templateUrl: './admin-product-editor-page.html', styleUrl: './admin-product-editor-page.css',
})
export class AdminProductEditorPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifications = inject(NotificationService);
  private readonly cloudinary = inject(CloudinaryService);
  readonly productId = this.route.snapshot.paramMap.get('id');
  readonly isEdit = computed(() => this.productId !== null);
  readonly product = this.productId ? toSignal(this.store.select(selectProductById(this.productId)), { initialValue: null }) : null;
  readonly sagas = toSignal(this.store.select(selectAllSagas), { initialValue: [] as Saga[] });
  readonly sagaOptions = computed<readonly AdminSelectOption[]>(() => this.sagas().map((saga) => ({ value: saga.id, label: saga.name })));
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly missingProduct = signal(false);
  readonly imageMode = signal<ImageMode>('upload');
  readonly selectedFile = signal<File | null>(null);
  readonly remoteUrl = signal('');
  readonly imagePreview = signal<string | null>(null);
  readonly imageIsTemporary = signal(false);
  readonly hasPreparedUpload = signal(false);
  readonly imageError = signal('');
  readonly formError = signal('');
  readonly priceWasEdited = signal(false);
  readonly calculatedSellingPrice = signal(0);
  readonly pricingInvalid = signal(false);
  /** A completed upload is retained after JSON Server failure, avoiding a duplicate paid upload on retry. */
  private preparedUpload: CloudinaryImageReference | null = null;
  private previewObjectUrl: string | null = null;
  private hydrated = false;

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(120)]],
    volume: [1, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
    edition: ['English paperback', [Validators.required, Validators.maxLength(100)]],
    originalPrice: [499, [Validators.required, Validators.min(1), Validators.pattern(/^\d+(\.\d{1,2})?$/)]],
    discountPercent: [0, [Validators.required, Validators.min(0), Validators.max(99.99), Validators.pattern(/^\d+(\.\d{1,2})?$/)]],
    stock: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    sagaId: ['', Validators.required],
    description: ['', [Validators.maxLength(3000)]],
  });

  ngOnInit(): void {
    this.store.dispatch(ProductsActions.loadProducts());
    this.store.dispatch(SagasActions.loadSagas());
    this.calculatedSellingPrice.set(499);
    this.form.controls.originalPrice.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.onPricingChanged());
    this.form.controls.discountPercent.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.onPricingChanged());
    if (this.productId) {
      this.store.select(selectProductById(this.productId)).pipe(filter((product): product is MangaProduct => !!product), take(1), takeUntilDestroyed(this.destroyRef)).subscribe((product) => {
        // Legacy rounded or incomplete prices are kept untouched unless an administrator changes a pricing control.
        this.form.patchValue({ title: product.title, volume: product.volume, edition: product.edition, originalPrice: product.originalPrice ?? product.price, discountPercent: product.originalPrice === null ? 0 : product.discountPercent, stock: product.stock, sagaId: product.sagaId, description: product.description });
        this.calculatedSellingPrice.set(product.price);
        this.imagePreview.set(product.coverImage);
        this.hydrated = true;
      });
      this.store.select((state: { products: { status: string } }) => state.products.status).pipe(filter((status) => status === 'loaded' || status === 'error'), take(1), takeUntilDestroyed(this.destroyRef)).subscribe((status) => { if (status === 'loaded' && !this.product?.()) this.missingProduct.set(true); });
    }
    this.actions$.pipe(ofType(ProductsActions.productCreated), takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.saving.set(false); this.notifications.show('success', 'Product created.'); void this.router.navigate(['/admin/products']); });
    this.actions$.pipe(ofType(ProductsActions.productUpdated), takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.saving.set(false); this.notifications.show('success', 'Product changes saved.'); void this.router.navigate(['/admin/products']); });
    this.actions$.pipe(ofType(ProductsActions.productCreateFailed, ProductsActions.productUpdateFailed), takeUntilDestroyed(this.destroyRef)).subscribe(({ message }) => { this.saving.set(false); this.formError.set(message); this.notifications.show('error', message); });
    this.destroyRef.onDestroy(() => this.releasePreview());
  }

  onPricingChanged(): void {
    if (!this.hydrated && this.isEdit()) return;
    if (this.hydrated || !this.isEdit()) this.priceWasEdited.set(true);
    const result = calculateDiscountedPrice(Math.round(this.form.controls.originalPrice.value), this.form.controls.discountPercent.value);
    this.pricingInvalid.set(!result.valid);
    if (result.valid && result.sellingPrice !== null) this.calculatedSellingPrice.set(result.sellingPrice);
  }
  setSaga(sagaId: string): void { this.form.controls.sagaId.setValue(sagaId); }
  setImageMode(mode: ImageMode): void {
    if (mode !== this.imageMode()) {
      this.clearPreparedUpload(); this.releasePreview(); this.selectedFile.set(null);
      this.remoteUrl.set(''); this.imagePreview.set(this.product?.()?.coverImage ?? null); this.imageIsTemporary.set(false);
    }
    this.imageMode.set(mode); this.imageError.set('');
  }
  setRemoteUrl(value: string): void {
    if (value !== this.remoteUrl()) {
      this.clearPreparedUpload();
      this.imagePreview.set(this.product?.()?.coverImage ?? null);
      this.imageIsTemporary.set(false);
    }
    this.remoteUrl.set(value);
  }
  async chooseFile(file: File | null): Promise<void> {
    if (!file) return;
    this.imageError.set('');
    const validation = validateImageFile(file);
    if (validation) { this.imageError.set(validation); return; }
    try {
      const preview = await decodeImageFile(file);
      if (this.destroyRef.destroyed) return;
      this.clearPreparedUpload();
      this.releasePreview();
      this.previewObjectUrl = URL.createObjectURL(file);
      this.imagePreview.set(this.previewObjectUrl);
      this.imageIsTemporary.set(true);
      this.selectedFile.set(file);
      this.remoteUrl.set('');
      this.formError.set('');
      void preview;
    } catch { this.imageError.set('This file could not be decoded as an image. Choose another file.'); }
  }
  onFileInput(event: Event): void { const file = (event.target as HTMLInputElement).files?.item(0) ?? null; void this.chooseFile(file); (event.target as HTMLInputElement).value = ''; }
  onDrop(event: DragEvent): void { event.preventDefault(); void this.chooseFile(event.dataTransfer?.files.item(0) ?? null); }
  onDragOver(event: DragEvent): void { event.preventDefault(); }
  importImage(): void {
    const value = this.remoteUrl().trim();
    if (!value) { this.imageError.set('Enter an image URL to import.'); return; }
    this.imageError.set('');
    this.uploading.set(true);
    this.cloudinary.importRemoteImage(value).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (reference) => { this.uploading.set(false); this.clearPreparedUpload(); this.releasePreview(); this.preparedUpload = reference; this.hasPreparedUpload.set(true); this.selectedFile.set(null); this.imagePreview.set(reference.url); this.imageIsTemporary.set(false); this.remoteUrl.set(value); },
      error: (error: Error) => { this.uploading.set(false); this.imageError.set(`Image import failed: ${error.message} Select a local image or try another public URL.`); },
    });
  }
  removeSelectedImage(): void {
    this.clearPreparedUpload(); this.releasePreview(); this.selectedFile.set(null); this.remoteUrl.set('');
    this.imagePreview.set(this.product?.()?.coverImage ?? null); this.imageIsTemporary.set(false); this.imageError.set('');
  }
  async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving() || this.uploading()) return;
    const raw = this.form.getRawValue();
    const saga = this.sagas().find((item) => item.id === raw.sagaId);
    if (!saga) { this.formError.set('Choose a valid saga from the catalogue.'); return; }
    const normalizedOriginalPrice = Math.round(raw.originalPrice);
    const pricing = calculateDiscountedPrice(normalizedOriginalPrice, raw.discountPercent);
    if (!pricing.valid || pricing.sellingPrice === null) { this.formError.set('Enter a positive original price and a discount below 100%. Free or invalid prices are not supported.'); return; }
    this.formError.set('');
    this.saving.set(true);
    let image = this.preparedUpload;
    if (!image && this.selectedFile()) {
      this.uploading.set(true);
      try { image = await firstValue(this.cloudinary.uploadFile(this.selectedFile()!)); this.preparedUpload = image; this.hasPreparedUpload.set(true); this.imagePreview.set(image.url); this.imageIsTemporary.set(false); this.releasePreview(); }
      catch (error) { this.uploading.set(false); this.saving.set(false); this.imageError.set(error instanceof Error ? error.message : 'Image upload failed.'); return; }
      this.uploading.set(false);
    }
    const existing = this.product?.() ?? null;
    if (!this.isEdit() && !image) { this.saving.set(false); this.imageError.set('Upload or import a product cover before creating the product.'); return; }
    if (this.isEdit() && this.selectedFile() && !image) { this.saving.set(false); this.imageError.set('The replacement image has not been stored yet.'); return; }
    const association = productSagaAssociation(saga);
    const createdAt = productCreatedAt(existing);
    const product: MangaProduct = {
      id: existing?.id ?? `nakama-${Date.now()}`,
      title: raw.title.trim(), ...association, volume: raw.volume, edition: raw.edition.trim(),
      // Preserve legacy persisted selling price for unrelated edits; explicitly changed pricing uses whole-INR rounding.
      price: existing && !this.priceWasEdited() ? existing.price : pricing.sellingPrice,
      originalPrice: existing && !this.priceWasEdited() ? existing.originalPrice : normalizedOriginalPrice,
      discountPercent: existing && !this.priceWasEdited() ? existing.discountPercent : raw.discountPercent,
      coverImage: image?.url ?? existing?.coverImage ?? null,
      imagePublicId: image?.publicId ?? existing?.imagePublicId,
      description: raw.description.trim(), stock: raw.stock, rating: existing?.rating ?? 0,
      addedAt: existing?.addedAt ?? createdAt ?? new Date().toISOString(), createdAt,
      isListed: existing?.isListed ?? true,
    };
    if (existing) this.store.dispatch(ProductsActions.productUpdateRequested({ productId: existing.id, changes: product }));
    else this.store.dispatch(ProductsActions.productCreateRequested({ product }));
  }
  fieldInvalid(field: keyof typeof this.form.controls): boolean { const control = this.form.controls[field]; return control.invalid && control.touched; }
  get savings(): number { return Math.max(0, this.form.controls.originalPrice.value - this.calculatedSellingPrice()); }
  private clearPreparedUpload(): void { this.preparedUpload = null; this.hasPreparedUpload.set(false); }
  private releasePreview(): void { if (this.previewObjectUrl) URL.revokeObjectURL(this.previewObjectUrl); this.previewObjectUrl = null; }
}

function firstValue<T>(source: import('rxjs').Observable<T>): Promise<T> {
  return new Promise((resolve, reject) => source.pipe(take(1)).subscribe({ next: resolve, error: reject }));
}

function decodeImageFile(file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Unable to decode image')); };
    image.src = url;
  });
}
