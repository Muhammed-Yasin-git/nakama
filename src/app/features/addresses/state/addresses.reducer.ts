
import { createEntityAdapter, EntityState } from '@ngrx/entity';
import { createFeature, createReducer, on } from '@ngrx/store';

import type { Address } from '../../../core/interfaces/address.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { AddressesActions } from './addresses.actions';

export type AddressesStatus = 'idle' | 'loading' | 'loaded' | 'error';

export type AddressMutation =
  | 'saving'
  | 'deleting'
  | 'defaulting'
  | null;

export interface AddressesState extends EntityState<Address> {
  userId: string | null;
  status: AddressesStatus;
  mutation: AddressMutation;
  error: string | null;
}

export const addressesAdapter = createEntityAdapter<Address>();

export const initialAddressesState: AddressesState =
  addressesAdapter.getInitialState({
    userId: null,
    status: 'idle',
    mutation: null,
    error: null,
  });

export const addressesReducer = createReducer(
  initialAddressesState,

  on(AddressesActions.loadRequested, (state) => ({
    ...state,
    status: 'loading' as const,
    error: null,
  })),

  on(AddressesActions.loadSucceeded, (_state, { userId, addresses }) =>
    addressesAdapter.setAll(
      normalizeDefaults(
        addresses.filter((address) => address.userId === userId),
      ),
      {
        ...initialAddressesState,
        userId,
        status: 'loaded',
        mutation: null,
        error: null,
      },
    ),
  ),

  on(AddressesActions.loadFailed, (state, { message }) => ({
    ...state,
    status: 'error' as const,
    mutation: null,
    error: message,
  })),

  on(
    AddressesActions.createRequested,
    AddressesActions.updateRequested,
    (state) => ({
      ...state,
      mutation: 'saving' as const,
      error: null,
    }),
  ),

  on(AddressesActions.deleteRequested, (state) => ({
    ...state,
    mutation: 'deleting' as const,
    error: null,
  })),

  on(AddressesActions.setDefaultRequested, (state) => ({
    ...state,
    mutation: 'defaulting' as const,
    error: null,
  })),

  on(AddressesActions.createSucceeded, (state, { address }) => {
    if (state.userId !== address.userId) {
      return { ...state, mutation: null };
    }

    const currentAddresses = Object.values(state.entities).filter(
      (entry): entry is Address => !!entry,
    );

    const addresses = normalizeDefaults(
      [...currentAddresses, address],
      address.isDefault ? address.id : undefined,
    );

    return addressesAdapter.setAll(addresses, {
      ...state,
      status: 'loaded',
      mutation: null,
      error: null,
    });
  }),

  on(AddressesActions.updateSucceeded, (state, { address }) => {
    if (
      state.userId !== address.userId ||
      !state.entities[address.id]
    ) {
      return { ...state, mutation: null };
    }

    const addresses = normalizeDefaults(
      Object.values(state.entities)
        .filter((entry): entry is Address => !!entry)
        .map((current) =>
          current.id === address.id ? address : current,
        ),
      address.isDefault ? address.id : undefined,
    );

    return addressesAdapter.setAll(addresses, {
      ...state,
      status: 'loaded',
      mutation: null,
      error: null,
    });
  }),

  on(
    AddressesActions.deleteSucceeded,
    (state, { addressId, addresses }) => {
      if (!state.userId) {
        return state;
      }

      return addressesAdapter.setAll(
        normalizeDefaults(
          addresses.filter(
            (address) => address.userId === state.userId,
          ),
        ),
        {
          ...state,
          status: 'loaded',
          mutation: null,
          error: null,
        },
      );
    },
  ),

  on(
    AddressesActions.defaultSetSucceeded,
    (state, { addresses }) =>
      state.userId
        ? addressesAdapter.setAll(
            normalizeDefaults(
              addresses.filter(
                (address) => address.userId === state.userId,
              ),
            ),
            {
              ...state,
              status: 'loaded',
              mutation: null,
              error: null,
            },
          )
        : state,
  ),

  on(AddressesActions.mutationFailed, (state, { message }) => ({
    ...state,
    mutation: null,
    error: message,
  })),

  on(AddressesActions.errorCleared, (state) => ({
    ...state,
    error: null,
  })),

  on(
    AuthActions.restoreSessionRequested,
    AuthActions.loginRequested,
    AuthActions.registrationRequested,
    AuthActions.logoutRequested,
    AuthActions.logoutSucceeded,
    AddressesActions.stateCleared,
    () => ({ ...initialAddressesState }),
  ),
);

function normalizeDefaults(
  addresses: Address[],
  preferredId?: string,
): Address[] {
  if (preferredId) {
    return addresses.map((address) => ({
      ...address,
      isDefault: address.id === preferredId,
    }));
  }

  let defaultSeen = false;

  return addresses.map((address) => {
    if (!address.isDefault) {
      return address;
    }

    if (!defaultSeen) {
      defaultSeen = true;
      return address;
    }

    return {
      ...address,
      isDefault: false,
    };
  });
}

export const addressesFeature = createFeature({
  name: 'addresses',
  reducer: addressesReducer,
});
