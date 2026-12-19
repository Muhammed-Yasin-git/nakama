import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { productsFeature } from './products.reducer';
import { ProductsEffects } from './products.effects';

export const productsStateProviders = [
  provideState(productsFeature),
  provideEffects(ProductsEffects),
];
