import { createSelector } from '@ngrx/store';
import { addressesAdapter, addressesFeature, type AddressesState } from './addresses.reducer';

const entitySelectors = addressesAdapter.getSelectors();
export const selectAddressesState = (state: { addresses: AddressesState }) => state.addresses;
export const selectAllAddresses = createSelector(selectAddressesState, entitySelectors.selectAll);
export const selectAddressEntities = createSelector(selectAddressesState, entitySelectors.selectEntities);
export const selectAddressesStatus = addressesFeature.selectStatus;
export const selectAddressesMutation = addressesFeature.selectMutation;
export const selectAddressesError = addressesFeature.selectError;
export const selectDefaultAddress = createSelector(selectAllAddresses, (addresses) => addresses.find((address) => address.isDefault) ?? null);
