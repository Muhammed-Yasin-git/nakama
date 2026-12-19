/** Saved address owned by one prototype user in the JSON Server database. */
export interface Address {
  id: string;
  userId: string;
  label: AddressLabel;
  recipientName: string;
  mobileNumber: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AddressLabel = 'home' | 'work' | 'other';

/** Form/API payload; ownership and timestamps are assigned by the feature/service. */
export interface AddressInput {
  label: AddressLabel;
  recipientName: string;
  mobileNumber: string;
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

/** Immutable delivery details copied into an order when it is placed. */
export interface OrderAddressSnapshot {
  recipientName: string;
  mobileNumber: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
}
