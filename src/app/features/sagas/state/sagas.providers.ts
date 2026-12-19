import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { sagasFeature } from './sagas.reducer';
import { SagasEffects } from './sagas.effects';

export const sagasStateProviders = [
  provideState(sagasFeature),
  provideEffects(SagasEffects),
];
