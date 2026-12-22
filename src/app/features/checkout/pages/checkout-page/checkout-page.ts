
import { CurrencyPipe, UpperCasePipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import type { Dictionary } from '@ngrx/entity';

import type {
  Address,
  AddressInput,
} from '../../../../core/interfaces/address.interface';
import type {
  CheckoutMode,
  DirectPurchaseIntent,
} from '../../../../core/interfaces/checkout.interface';
import type { CartItem } from '../../../../core/interfaces/cart-item.interface';
import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';
import type {
  Order,
  PaymentMethod,
} from '../../../../core/interfaces/order.interface';

import {
  DEMO_UPI_ID,
  type DemoPaymentOutcome,
} from '../../../../core/services/demo-payment.service';
import { StockStatusPipe } from '../../../../core/pipes/stock-status.pipe';

import { AddressesActions } from '../../../addresses/state/addresses.actions';
import {
  selectAddressesError,
  selectAddressesMutation,
  selectAddressesStatus,
  selectAllAddresses,
} from '../../../addresses/state/addresses.selectors';

import {
  selectAllCartItems,
  selectCartHydrated,
} from '../../../cart/state/cart.selectors';

import { ProductsActions } from '../../../products/state/products.actions';
import {
  selectProductEntities,
  selectProductsError,
  selectProductsStatus,
} from '../../../products/state/products.selectors';

import { CheckoutActions } from '../../state/checkout.actions';
import {
  selectCheckoutBusy,
  selectCheckoutMessage,
  selectCheckoutMode,
  selectCheckoutStatus,
  selectCheckoutRestored,
  selectCreatedOrder,
  selectDirectPurchase,
  selectPriceReviewRequired,
} from '../../state/checkout.selectors';

import { CHECKOUT_CONFIG } from '../../../../core/config/checkout.config';
import { preferredDeliveryAddress } from '../../checkout-order.factory';

import { Footer } from '../../../../shared/components/footer/footer';
import { Navbar } from '../../../../shared/components/navbar/navbar';

// Validation patterns
const mobilePattern = /^[6-9]\d{9}$/;
const pinPattern = /^[1-9]\d{5}$/;

const namePattern = /^[\p{L}]+(?:[ .'-][\p{L}]+)*$/u;

const buildingPattern = /^[^\d\s][\p{L}\p{N}\s,./#-]*$/u;

const streetPattern = /^[\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]+)*$/u;

const cityPattern = /^[\p{L}]+(?:\s+[\p{L}]+)*$/u;

const statePattern =
  /^(Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal)$/;

interface CheckoutDisplayItem extends CartItem {
  product: MangaProduct;
}

@Component({
  selector: 'app-checkout-page',
  imports: [
    CurrencyPipe,
    UpperCasePipe,
    ReactiveFormsModule,
    RouterLink,
    StockStatusPipe,
    Navbar,
    Footer,
  ],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.css',
})
export class CheckoutPage implements OnInit, OnDestroy {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);

  private readonly cartItems = toSignal(
    this.store.select(selectAllCartItems),
    { initialValue: [] as CartItem[] },
  );

  private readonly products = toSignal(
    this.store.select(selectProductEntities),
    { initialValue: {} as Dictionary<MangaProduct> },
  );

  private readonly cartHydrated = toSignal(
    this.store.select(selectCartHydrated),
    { initialValue: false },
  );

  private readonly productStatus = toSignal(
    this.store.select(selectProductsStatus),
    { initialValue: 'idle' as const },
  );

  readonly productError = toSignal(
    this.store.select(selectProductsError),
    { initialValue: null },
  );

  readonly addresses = toSignal(
    this.store.select(selectAllAddresses),
    { initialValue: [] as Address[] },
  );

  readonly addressesStatus = toSignal(
    this.store.select(selectAddressesStatus),
    { initialValue: 'idle' as const },
  );

  readonly addressesMutation = toSignal(
    this.store.select(selectAddressesMutation),
    { initialValue: null },
  );

  readonly addressesError = toSignal(
    this.store.select(selectAddressesError),
    { initialValue: null },
  );

  readonly checkoutStatus = toSignal(
    this.store.select(selectCheckoutStatus),
    { initialValue: 'idle' as const },
  );

  readonly checkoutMode = toSignal(
    this.store.select(selectCheckoutMode),
    { initialValue: 'cart' as CheckoutMode },
  );

  readonly directPurchase = toSignal(
    this.store.select(selectDirectPurchase),
    { initialValue: null as DirectPurchaseIntent | null },
  );

  readonly checkoutRestored = toSignal(
    this.store.select(selectCheckoutRestored),
    { initialValue: false },
  );

  readonly checkoutBusy = toSignal(
    this.store.select(selectCheckoutBusy),
    { initialValue: false },
  );

  readonly checkoutMessage = toSignal(
    this.store.select(selectCheckoutMessage),
    { initialValue: null },
  );
  readonly priceReviewRequired = toSignal(
    this.store.select(selectPriceReviewRequired),
    { initialValue: false },
  );

  readonly order = toSignal(
    this.store.select(selectCreatedOrder),
    { initialValue: null as Order | null },
  );

  readonly selectedAddressId = signal<string | null>(null);

  readonly addressLimitReached = computed(
    () => this.addresses().length >= 2,
  );

  readonly canAddAddress = computed(
    () =>
      this.addressesStatus() === 'loaded' &&
      !this.addressLimitReached(),
  );

  readonly paymentMethod = signal<PaymentMethod>('cod');
  readonly demoOutcome = signal<DemoPaymentOutcome>('success');

  readonly addressEditorOpen = signal(false);
  readonly editingAddressId = signal<string | null>(null);

  readonly addressFormSubmitted = signal(false);
  readonly localError = signal<string | null>(null);

  readonly demoUpiId = DEMO_UPI_ID;
  readonly deliveryCharge = CHECKOUT_CONFIG.deliveryChargeInr;

  readonly indianStates = [
    'Andhra Pradesh',
    'Arunachal Pradesh',
    'Assam',
    'Bihar',
    'Chhattisgarh',
    'Goa',
    'Gujarat',
    'Haryana',
    'Himachal Pradesh',
    'Jharkhand',
    'Karnataka',
    'Kerala',
    'Madhya Pradesh',
    'Maharashtra',
    'Manipur',
    'Meghalaya',
    'Mizoram',
    'Nagaland',
    'Odisha',
    'Punjab',
    'Rajasthan',
    'Sikkim',
    'Tamil Nadu',
    'Telangana',
    'Tripura',
    'Uttar Pradesh',
    'Uttarakhand',
    'West Bengal',
  ];

  readonly productLoading = computed(
    () =>
      this.productStatus() === 'idle' ||
      this.productStatus() === 'loading',
  );

  readonly directPurchaseError = computed(() => {
    const intent = this.directPurchase();

    if (this.checkoutMode() !== 'direct' || !intent) {
      return null;
    }

    if (
      !Number.isInteger(intent.quantity) ||
      intent.quantity < 1 ||
      intent.quantity > 5
    ) {
      return 'Maximum 5 units allowed per product.';
    }

    const product = this.products()[intent.productId];

    if (!product) {
      return this.productLoading()
        ? null
        : 'This volume is no longer available.';
    }

    if (product.stock <= 0) {
      return 'This volume is currently out of stock.';
    }

    if (intent.quantity > product.stock) {
      return `Only ${product.stock} ${
        product.stock === 1 ? 'copy is' : 'copies are'
      } available for this volume.`;
    }

    return null;
  });

  readonly items = computed<CheckoutDisplayItem[]>(() => {
    if (this.checkoutMode() === 'direct') {
      const intent = this.directPurchase();

      const product = intent
        ? this.products()[intent.productId]
        : undefined;

      return product && intent
        ? [{ product, quantity: intent.quantity } as CheckoutDisplayItem]
        : [];
    }

    return this.cartItems().map((item) => ({
      ...item,
      product: this.products()[item.product.id] ?? item.product,
    }));
  });

  readonly totalQuantity = computed(() =>
    this.items().reduce(
      (sum, item) => sum + item.quantity,
      0,
    ),
  );

  readonly subtotal = computed(() =>
    this.items().reduce(
      (sum, item) =>
        sum +
        (item.product.originalPrice ?? item.product.price) *
          item.quantity,
      0,
    ),
  );

  readonly discountTotal = computed(() =>
    this.items().reduce(
      (sum, item) =>
        sum +
        Math.max(
          0,
          (item.product.originalPrice ?? item.product.price) -
            item.product.price,
        ) *
          item.quantity,
      0,
    ),
  );

  readonly total = computed(
    () => this.subtotal() - this.discountTotal() + this.deliveryCharge,
  );

  readonly selectedAddress = computed(
    () =>
      this.addresses().find(
        (address) => address.id === this.selectedAddressId(),
      ) ?? null,
  );

  readonly showDefaultAddressOption = computed(() => {
    const editingId = this.editingAddressId();

    if (!editingId) return true;

    const address = this.addresses().find(
      (item) => item.id === editingId,
    );

    return !address?.isDefault;
  });

  readonly addressBusy = computed(
    () => this.addressesMutation() !== null,
  );

  // Address form with the same validation rules as the Profile page.
  readonly addressForm = this.formBuilder.nonNullable.group({
    label: this.formBuilder.nonNullable.control<'home' | 'work' | 'other'>(
      'home',
      Validators.required,
    ),

    recipientName: [
      '',
      [
        Validators.required,
        Validators.pattern(namePattern),
        Validators.maxLength(80),
      ],
    ],

    mobileNumber: [
      '',
      [
        Validators.required,
        Validators.pattern(mobilePattern),
      ],
    ],

    addressLine1: [
      '',
      [
        Validators.required,
        Validators.pattern(buildingPattern),
        Validators.maxLength(20),
      ],
    ],

    addressLine2: [
      '',
      [
        Validators.required,
        Validators.pattern(streetPattern),
        Validators.maxLength(15),
      ],
    ],

    landmark: ['', Validators.maxLength(100)],

    city: [
      '',
      [
        Validators.required,
        Validators.pattern(cityPattern),
        Validators.maxLength(15),
      ],
    ],

    state: [
      '',
      [
        Validators.required,
        Validators.pattern(statePattern),
      ],
    ],

    postalCode: [
      '',
      [
        Validators.required,
        Validators.pattern(pinPattern),
      ],
    ],

    isDefault: [false],
  });

  private readonly chooseDefaultAddress = effect(() => {
    const addresses = this.addresses();

    if (
      this.addressesStatus() !== 'loaded' ||
      this.selectedAddressId()
    ) {
      return;
    }

    const preferred = preferredDeliveryAddress(addresses);

    if (preferred) {
      this.selectedAddressId.set(preferred.id);
    }
  });

  private readonly closeAddressEditorOnSuccess = effect(() => {
    if (!this.addressFormSubmitted()) return;

    if (this.addressesError()) {
      this.addressFormSubmitted.set(false);
      return;
    }

    if (
      this.addressesStatus() !== 'loaded' ||
      this.addressBusy()
    ) {
      return;
    }

    const preferredId =
      this.editingAddressId() ??
      this.addresses().at(-1)?.id ??
      null;

    if (preferredId) {
      this.selectedAddressId.set(preferredId);
    }

    this.addressFormSubmitted.set(false);
    this.addressEditorOpen.set(false);
    this.editingAddressId.set(null);
    this.addressForm.reset(emptyAddressForm());
  });

  // Wait until persisted checkout information has been restored.
  private readonly redirectEmptyCart = effect(() => {
    const restored = this.checkoutRestored();
    const status = this.checkoutStatus();
    const mode = this.checkoutMode();
    const hydrated = this.cartHydrated();
    const cartLength = this.cartItems().length;
    const directPurchase = this.directPurchase();

    if (!restored) {
      return;
    }

    if (
      status === 'success' ||
      status === 'creating' ||
      status === 'simulating'
    ) {
      return;
    }

    const shouldRedirect =
      (mode === 'cart' && hydrated && cartLength === 0) ||
      (mode === 'direct' && !directPurchase);

    if (shouldRedirect) {
      void this.router.navigate(['/cart'], {
        replaceUrl: true,
      });
    }
  });

  ngOnInit(): void {
    // Request restoration before the redirect check can proceed.
    this.store.dispatch(
      CheckoutActions.checkoutRestorationRequested(),
    );

    this.store.dispatch(ProductsActions.loadProducts());
    this.store.dispatch(AddressesActions.loadRequested());
  }

  ngOnDestroy(): void {
    // Keep persisted intent available for browser refresh.
    // Explicit checkout-exit handling will clear it separately.
  }

  setPaymentMethod(method: PaymentMethod): void {
    this.paymentMethod.set(method);
    this.localError.set(null);
  }

  setDemoOutcome(outcome: DemoPaymentOutcome): void {
    this.demoOutcome.set(outcome);
  }

  selectAddress(addressId: string): void {
    this.selectedAddressId.set(addressId);
    this.localError.set(null);
  }

  onDemoOutcomeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;

    if (value === 'success' || value === 'failure') {
      this.setDemoOutcome(value);
    }
  }

  retryAddresses(): void {
    this.store.dispatch(AddressesActions.loadRequested());
  }

  retryProducts(): void {
    this.store.dispatch(ProductsActions.loadProducts());
  }

  submitOrder(): void {
    if (this.checkoutBusy()) return;

    this.localError.set(null);

    const addressId = this.selectedAddressId();

    if (!addressId) {
      this.localError.set(
        'Choose or add a delivery address before continuing.',
      );
      return;
    }

    if (this.paymentMethod() === 'cod') {
      this.store.dispatch(
        CheckoutActions.codOrderRequested({ addressId }),
      );
    } else {
      this.store.dispatch(
        CheckoutActions.upiSimulationRequested({
          addressId,
          outcome: this.demoOutcome(),
        }),
      );
    }
  }

  openAddressEditor(address?: Address): void {
    if (this.addressBusy() || this.checkoutBusy()) return;
    if (!address && !this.canAddAddress()) return;

    this.editingAddressId.set(address?.id ?? null);

    this.addressForm.reset(
      address
        ? {
            label: address.label,
            recipientName: address.recipientName,
            mobileNumber: address.mobileNumber,
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2 ?? '',
            landmark: address.landmark ?? '',
            city: address.city,
            state: address.state,
            postalCode: address.postalCode,
            isDefault: address.isDefault,
          }
        : {
            ...emptyAddressForm(),
            recipientName: '',
            mobileNumber: '',
            isDefault: this.addresses().length === 0,
          },
    );

    this.store.dispatch(AddressesActions.errorCleared());
    this.addressEditorOpen.set(true);
  }

  closeAddressEditor(): void {
    if (this.addressBusy()) return;

    this.addressEditorOpen.set(false);
    this.addressFormSubmitted.set(false);
    this.editingAddressId.set(null);

    this.store.dispatch(AddressesActions.errorCleared());
  }

  saveAddress(): void {
    if (this.addressBusy()) return;

    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      return;
    }

    this.addressFormSubmitted.set(true);

    const input: AddressInput = this.addressForm.getRawValue();
    const addressId = this.editingAddressId();

    if (addressId) {
      this.store.dispatch(
        AddressesActions.updateRequested({
          addressId,
          input,
        }),
      );
    } else {
      this.store.dispatch(
        AddressesActions.createRequested({ input }),
      );
    }
  }

  fieldInvalid(
    field: keyof typeof this.addressForm.controls,
  ): boolean {
    const control = this.addressForm.controls[field];

    return control.invalid && (control.dirty || control.touched);
  }

  fieldError(
    field: keyof typeof this.addressForm.controls,
  ): string {
    const control = this.addressForm.controls[field];

    if (control.hasError('required')) {
      return 'This field is required.';
    }

    if (control.hasError('pattern')) {
      switch (field) {
        case 'recipientName':
          return 'Use letters, spaces, apostrophes, dots or hyphens only.';

        case 'mobileNumber':
          return 'Enter a valid 10-digit mobile number starting with 6–9.';

        case 'addressLine1':
          return 'House / building cannot start with a number.';

        case 'addressLine2':
          return 'Street / locality can contain only letters, numbers and spaces.';

        case 'city':
          return 'City must contain only letters and spaces.';

        case 'state':
          return 'Please select a valid Indian state.';

        case 'postalCode':
          return 'Enter a valid 6-digit PIN code.';
      }
    }

    if (control.hasError('minlength')) {
      return 'Enter at least 2 characters.';
    }

    if (control.hasError('maxlength')) {
      if (field === 'addressLine2' || field === 'city') {
        return 'Maximum 15 characters allowed.';
      }

      return 'This value is too long.';
    }

    return 'Please check this value.';
  }
}

function emptyAddressForm() {
  return {
    label: 'home' as const,
    recipientName: '',
    mobileNumber: '',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    city: '',
    state: '',
    postalCode: '',
    isDefault: false,
  };
}
