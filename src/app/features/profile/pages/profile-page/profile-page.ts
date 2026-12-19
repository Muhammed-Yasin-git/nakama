
import { DatePipe, UpperCasePipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { toSignal } from '@angular/core/rxjs-interop';

import { ProfilePhotoService } from '../../../../core/services/profile-photo.service';
import type {
  Address,
  AddressInput,
} from '../../../../core/interfaces/address.interface';

import { Footer } from '../../../../shared/components/footer/footer';
import { Navbar } from '../../../../shared/components/navbar/navbar';
import { ConfirmModal } from '../../../../shared/components/confirm-modal/confirm-modal';

import { AddressesActions } from '../../../addresses/state/addresses.actions';
import {
  selectAddressesError,
  selectAddressesMutation,
  selectAddressesStatus,
  selectAllAddresses,
} from '../../../addresses/state/addresses.selectors';

import { ProfileActions } from '../../state/profile.actions';
import {
  selectCustomerProfile,
  selectProfileError,
  selectProfileLoading,
  selectProfileSaving,
  selectProfileStatus,
} from '../../state/profile.selectors';

// ========================================
// VALIDATION PATTERNS
// ========================================

const mobilePattern = /^[6-9]\d{9}$/;
const pinPattern = /^[1-9]\d{5}$/;

const namePattern = /^[\p{L}]+(?:[ .'-][\p{L}]+)*$/u;

// House/building cannot start with a number
const buildingPattern = /^[^\d\s][\p{L}\p{N}\s,./#-]*$/u;

// Street: letters, numbers and spaces
const streetPattern = /^[\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]+)*$/u;

// City: letters and spaces only
const cityPattern = /^[\p{L}]+(?:\s+[\p{L}]+)*$/u;

@Component({
  selector: 'app-profile-page',
  imports: [
    DatePipe,
    UpperCasePipe,
    ReactiveFormsModule,
    RouterLink,
    Navbar,
    Footer,
    ConfirmModal,
  ],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css',
})
export class ProfilePage implements OnInit {
  private readonly store = inject(Store);
  private readonly formBuilder = inject(FormBuilder);
  private readonly profilePhotoService = inject(ProfilePhotoService);

  // ========================================
  // INDIAN STATES
  // ========================================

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

  // ========================================
  // PROFILE STATE
  // ========================================

  readonly profile = toSignal(
    this.store.select(selectCustomerProfile),
    { initialValue: null },
  );

  readonly profileLoading = toSignal(
    this.store.select(selectProfileLoading),
    { initialValue: true },
  );

  readonly profileSaving = toSignal(
    this.store.select(selectProfileSaving),
    { initialValue: false },
  );

  readonly profileStatus = toSignal(
    this.store.select(selectProfileStatus),
    { initialValue: 'idle' as const },
  );

  readonly profileError = toSignal(
    this.store.select(selectProfileError),
    { initialValue: null },
  );

  // ========================================
  // ADDRESS STATE
  // ========================================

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

  readonly addressModalOpen = signal(false);
  readonly editingAddressId = signal<string | null>(null);
  readonly addressSubmitted = signal(false);

  readonly addressPendingDelete = signal<Address | null>(null);

  readonly pendingDeleteAddressDetails = computed(() => {
    const address = this.addressPendingDelete();

    if (!address) return null;

    return [
      address.recipientName,
      address.addressLine1,
      address.addressLine2,
      `${address.city}, ${address.state} ${address.postalCode}`,
    ]
      .filter(Boolean)
      .join(' · ');
  });

  readonly showProfileMessage = signal(false);
  readonly photoPreview = signal<string | null>(null);
  readonly photoLocalError = signal<string | null>(null);
  readonly photoProcessing = signal(false);

  readonly addressLimitReached = computed(
    () => this.addresses().length >= 2,
  );

  readonly canAddAddress = computed(
    () =>
      this.addressesStatus() === 'loaded' &&
      !this.addressLimitReached(),
  );

  // ========================================
  // PROFILE FORM
  // ========================================

  readonly profileForm = this.formBuilder.nonNullable.group({
    username: [
      '',
      [
        Validators.required,
        Validators.minLength(3),
        Validators.pattern(/^[a-zA-Z0-9_]+$/),
      ],
    ],
    mobileNumber: ['', [Validators.pattern(mobilePattern)]],
  });

  // ========================================
  // ADDRESS FORM
  // ========================================

  readonly addressForm = this.formBuilder.nonNullable.group({
    label: this.formBuilder.nonNullable.control<
      'home' | 'work' | 'other'
    >('home', Validators.required),

    recipientName: [
      '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(80),
        Validators.pattern(namePattern),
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
        Validators.maxLength(20),
        Validators.pattern(buildingPattern),
      ],
    ],

    addressLine2: [
      '',
      [
        Validators.required,
        Validators.maxLength(15),
        Validators.pattern(streetPattern),
      ],
    ],

    landmark: ['', Validators.maxLength(100)],

    city: [
      '',
      [
        Validators.required,
        Validators.maxLength(15),
        Validators.pattern(cityPattern),
      ],
    ],

    state: ['', [Validators.required]],

    postalCode: [
      '',
      [
        Validators.required,
        Validators.pattern(pinPattern),
      ],
    ],

    isDefault: [false],
  });

  // ========================================
  // ADDRESS STATUS
  // ========================================

  readonly addressSaving = computed(
    () => this.addressesMutation() === 'saving',
  );

  readonly addressBusy = computed(
    () => this.addressesMutation() !== null,
  );

  // ========================================
  // PROFILE FORM EFFECT
  // ========================================

  private readonly profileFormEffect = effect(() => {
    const profile = this.profile();

    if (!profile) return;

    this.profileForm.patchValue({
      username: profile.username,
      mobileNumber: profile.mobileNumber,
    });
  });

  // ========================================
  // ADDRESS SAVE EFFECT
  // ========================================

  private readonly addressSaveEffect = effect(() => {
    if (!this.addressSubmitted() || this.addressSaving()) return;

    if (this.addressesError()) {
      this.addressSubmitted.set(false);
      return;
    }

    if (this.addressesStatus() === 'loaded') {
      this.addressSubmitted.set(false);
      this.addressModalOpen.set(false);

      this.addressForm.reset({
        label: 'home',
        recipientName: '',
        mobileNumber: '',
        addressLine1: '',
        addressLine2: '',
        landmark: '',
        city: '',
        state: '',
        postalCode: '',
        isDefault: false,
      });

      this.editingAddressId.set(null);
    }
  });

  // ========================================
  // PROFILE PHOTO EFFECT
  // ========================================

  private readonly photoStateEffect = effect(() => {
    const status = this.profileStatus();

    if (status === 'loaded' || status === 'error') {
      this.photoPreview.set(null);
      this.photoProcessing.set(false);
    }
  });

  // ========================================
  // INITIALIZATION
  // ========================================

  ngOnInit(): void {
    this.store.dispatch(ProfileActions.loadRequested());
    this.store.dispatch(AddressesActions.loadRequested());
  }

  // ========================================
  // SAVE PROFILE
  // ========================================

  saveProfile(): void {
    if (this.profileForm.invalid || this.profileSaving()) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.showProfileMessage.set(false);

    this.store.dispatch(
      ProfileActions.updateRequested({
        update: {
          username: this.profileForm.controls.username.value,
          mobileNumber: this.profileForm.controls.mobileNumber.value,
        },
      }),
    );

    this.showProfileMessage.set(true);
  }

  retryAddresses(): void {
    this.store.dispatch(AddressesActions.loadRequested());
  }

  retryProfile(): void {
    this.store.dispatch(ProfileActions.loadRequested());
  }

  // ========================================
  // ADD NEW ADDRESS
  // ========================================

  openNewAddress(): void {
    if (this.addressBusy() || !this.canAddAddress()) return;

    this.editingAddressId.set(null);

    this.addressForm.reset({
      label: 'home',
      recipientName: this.profile()?.username ?? '',
      mobileNumber: this.profile()?.mobileNumber ?? '',
      addressLine1: '',
      addressLine2: '',
      landmark: '',
      city: '',
      state: '',
      postalCode: '',
      isDefault: this.addresses().length === 0,
    });

    this.addressModalOpen.set(true);
  }

  // ========================================
  // PROFILE PHOTO
  // ========================================

  async handlePhotoChange(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    input.value = '';

    if (!file || this.photoProcessing()) return;

    this.photoLocalError.set(null);
    this.photoProcessing.set(true);

    try {
      const compressedPhoto =
        await this.profilePhotoService.resizeAndCompress(file);

      this.photoPreview.set(compressedPhoto);

      this.store.dispatch(
        ProfileActions.photoUpdateRequested({
          profilePhoto: compressedPhoto,
        }),
      );
    } catch (error) {
      this.photoProcessing.set(false);

      this.photoLocalError.set(
        error instanceof Error
          ? error.message
          : 'This image could not be processed.',
      );
    }
  }

  // ========================================
  // EDIT ADDRESS
  // ========================================

  editAddress(address: Address): void {
    if (this.addressBusy()) return;

    this.editingAddressId.set(address.id);

    this.addressForm.reset({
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
    });

    this.addressModalOpen.set(true);
  }

  closeAddressModal(): void {
    if (this.addressSaving()) return;

    this.addressModalOpen.set(false);
    this.addressSubmitted.set(false);

    this.store.dispatch(AddressesActions.errorCleared());

    this.editingAddressId.set(null);
  }

  // ========================================
  // SAVE ADDRESS
  // ========================================

  saveAddress(): void {
    if (this.addressForm.invalid || this.addressSaving()) {
      this.addressForm.markAllAsTouched();
      return;
    }

    const input: AddressInput = this.addressForm.getRawValue();
    const addressId = this.editingAddressId();

    this.addressSubmitted.set(true);

    if (addressId) {
      this.store.dispatch(
        AddressesActions.updateRequested({ addressId, input }),
      );
    } else {
      this.store.dispatch(
        AddressesActions.createRequested({ input }),
      );
    }
  }

  // ========================================
  // DELETE ADDRESS
  // ========================================

  deleteAddress(address: Address): void {
    if (this.addressBusy()) return;

    this.addressPendingDelete.set(address);
  }

  closeDeleteConfirmation(): void {
    this.addressPendingDelete.set(null);
  }

  confirmDeleteAddress(): void {
    const address = this.addressPendingDelete();

    if (!address || this.addressBusy()) return;

    this.store.dispatch(
      AddressesActions.deleteRequested({ addressId: address.id }),
    );

    this.addressPendingDelete.set(null);
  }

  // ========================================
  // SET DEFAULT ADDRESS
  // ========================================

  setDefault(address: Address): void {
    if (this.addressBusy()) return;

    if (!address.isDefault) {
      this.store.dispatch(
        AddressesActions.setDefaultRequested({
          addressId: address.id,
        }),
      );
    }
  }

  // ========================================
  // REAL-TIME FIELD VALIDATION
  // ========================================

  fieldInvalid(
    field: keyof typeof this.addressForm.controls,
  ): boolean {
    const control = this.addressForm.controls[field];

    return control.invalid && (control.dirty || control.touched);
  }

  // ========================================
  // FIELD ERROR MESSAGES
  // ========================================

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
          return 'Enter a valid 10-digit Indian mobile number starting with 6–9.';

        case 'addressLine1':
          return 'House / building cannot start with a number.';

        case 'addressLine2':
          return 'Street / locality can contain only letters, numbers and spaces.';

        case 'city':
          return 'City must contain only letters and spaces.';

        case 'postalCode':
          return 'Enter a 6-digit PIN code that does not start with 0.';

        default:
          return 'Please enter a valid value.';
      }
    }

    if (control.hasError('minlength')) {
      return `Enter at least ${control.errors?.['minlength'].requiredLength} characters.`;
    }

    if (control.hasError('maxlength')) {
      switch (field) {
        case 'addressLine1':
          return 'Maximum 20 characters allowed.';

        case 'addressLine2':
        case 'city':
          return 'Maximum 15 characters allowed.';

        default:
          return `Maximum ${control.errors?.['maxlength'].requiredLength} characters allowed.`;
      }
    }

    return 'Please check this value.';
  }
}
