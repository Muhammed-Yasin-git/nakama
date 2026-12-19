import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { cartFeature } from './cart.reducer';
import { CartEffects } from './cart.effects';

export const cartStateProviders = [provideState(cartFeature), provideEffects(CartEffects)];
