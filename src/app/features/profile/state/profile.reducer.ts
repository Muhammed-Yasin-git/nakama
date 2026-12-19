import { createFeature, createReducer, on } from '@ngrx/store';
import type { CustomerProfile } from '../../../core/interfaces/user.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { ProfileActions } from './profile.actions';

export type ProfileStatus = 'idle' | 'loading' | 'loaded' | 'saving' | 'uploading-photo' | 'error';

export interface ProfileState {
  profile: CustomerProfile | null;
  status: ProfileStatus;
  error: string | null;
}

export const initialProfileState: ProfileState = { profile: null, status: 'idle', error: null };

export const profileReducer = createReducer(
  initialProfileState,
  on(ProfileActions.loadRequested, (state) => ({ ...state, status: 'loading' as const, error: null })),
  on(ProfileActions.loadSucceeded, (_state, { profile }) => ({ profile, status: 'loaded' as const, error: null })),
  on(ProfileActions.loadFailed, (state, { message }) => ({ ...state, status: 'error' as const, error: message })),
  on(ProfileActions.updateRequested, (state) => ({ ...state, status: 'saving' as const, error: null })),
  on(ProfileActions.updateSucceeded, (_state, { profile }) => ({ profile, status: 'loaded' as const, error: null })),
  on(ProfileActions.updateFailed, (state, { message }) => ({ ...state, status: 'error' as const, error: message })),
  on(ProfileActions.photoUpdateRequested, (state) => ({ ...state, status: 'uploading-photo' as const, error: null })),
  on(ProfileActions.photoUpdateSucceeded, (_state, { profile }) => ({ profile, status: 'loaded' as const, error: null })),
  on(ProfileActions.photoUpdateFailed, (state, { message }) => ({ ...state, status: 'error' as const, error: message })),
  on(AuthActions.restoreSessionRequested, AuthActions.loginRequested, AuthActions.registrationRequested, AuthActions.logoutRequested, AuthActions.logoutSucceeded, ProfileActions.stateCleared, () => ({ ...initialProfileState })),
);

export const profileFeature = createFeature({ name: 'profile', reducer: profileReducer });
