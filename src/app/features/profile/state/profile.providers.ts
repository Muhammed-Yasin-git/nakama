import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { ProfileEffects } from './profile.effects';
import { profileFeature } from './profile.reducer';

export const profileStateProviders = [provideState(profileFeature), provideEffects(ProfileEffects)];
