import type { Address } from '../../../core/interfaces/address.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { AddressesActions } from './addresses.actions';
import { addressesReducer, initialAddressesState } from './addresses.reducer';
import { selectAllAddresses, selectAddressesState } from './addresses.selectors';

describe('addressesReducer', () => {
  it('keeps only addresses owned by the loaded user and at most one default', () => {
    const state = addressesReducer(initialAddressesState, AddressesActions.loadSucceeded({
      userId: 'reader-a',
      addresses: [address('home-a', 'reader-a', true), address('work-a', 'reader-a', true), address('other-b', 'reader-b', true)],
    }));

    expect(selectAllAddresses.projector(state)).toHaveLength(2);
    expect(selectAllAddresses.projector(state).filter((item) => item.isDefault)).toHaveLength(1);
    expect(state.userId).toBe('reader-a');
  });

  it('clears in-memory addresses when the authenticated session ends', () => {
    const loaded = addressesReducer(initialAddressesState, AddressesActions.loadSucceeded({ userId: 'reader-a', addresses: [address('home-a', 'reader-a')] }));
    const loggedOut = addressesReducer(loaded, AuthActions.logoutRequested());
    expect(selectAllAddresses.projector(loggedOut)).toEqual([]);
    expect(loggedOut.userId).toBeNull();
  });

  it('moves the default flag to a newly selected address', () => {
    const loaded = addressesReducer(initialAddressesState, AddressesActions.loadSucceeded({ userId: 'reader-a', addresses: [address('home-a', 'reader-a', true), address('work-a', 'reader-a')] }));
    const updated = addressesReducer(loaded, AddressesActions.defaultSetSucceeded({ addresses: [address('home-a', 'reader-a', false), address('work-a', 'reader-a', true)] }));
    expect(selectAllAddresses.projector(updated).filter((item) => item.isDefault).map((item) => item.id)).toEqual(['work-a']);
  });
});

function address(id: string, userId: string, isDefault = false): Address {
  return {
    id, userId, label: 'home', recipientName: 'Reader', mobileNumber: '9000000000',
    addressLine1: '12 Manga House', addressLine2: 'Story Street', city: 'Mumbai', state: 'Maharashtra',
    postalCode: '400001', isDefault, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  };
}
