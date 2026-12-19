import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { AddressesEffects } from './addresses.effects';
import { addressesFeature } from './addresses.reducer';

export const addressesStateProviders = [provideState(addressesFeature), provideEffects(AddressesEffects)];
