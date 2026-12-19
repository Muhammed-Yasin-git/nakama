import { createFeature, createReducer, on } from '@ngrx/store';
import { AuthActions } from './auth.actions';
import type { AuthState } from './auth.state';

export const initialAuthState: AuthState = {
  currentUser: null,
  status: 'restoring',
  operation: 'restore',
  error: null,
  sessionRestored: false,
};

export const authReducer = createReducer(
  initialAuthState,
  on(AuthActions.restoreSessionRequested, (state) => ({
    ...state,
    status: 'restoring' as const,
    operation: 'restore' as const,
    error: null,
    sessionRestored: false,
  })),
  on(AuthActions.sessionRestored, (state, { user }) => ({
    ...state,
    currentUser: user,
    status: user ? 'authenticated' as const : 'unauthenticated' as const,
    operation: null,
    error: null,
    sessionRestored: true,
  })),
  on(AuthActions.loginRequested, (state) => ({
    ...state,
    status: 'loading' as const,
    operation: 'login' as const,
    error: null,
  })),
  on(AuthActions.loginSucceeded, (state, { user }) => ({
    ...state,
    currentUser: user,
    status: 'authenticated' as const,
    operation: 'login' as const,
    error: null,
    sessionRestored: true,
  })),
  on(AuthActions.loginFailed, (state, { error }) => ({
    ...state,
    status: 'error' as const,
    operation: 'login' as const,
    error,
  })),
  on(AuthActions.registrationRequested, (state) => ({
    ...state,
    status: 'loading' as const,
    operation: 'register' as const,
    error: null,
  })),
  on(AuthActions.registrationSucceeded, (state, { user }) => ({
    ...state,
    currentUser: user,
    status: 'authenticated' as const,
    operation: 'register' as const,
    error: null,
    sessionRestored: true,
  })),
  on(AuthActions.registrationFailed, (state, { error }) => ({
    ...state,
    status: 'error' as const,
    operation: 'register' as const,
    error,
  })),
  on(AuthActions.authFeedbackCleared, (state) => ({
    ...state,
    status: state.currentUser ? 'authenticated' as const : 'unauthenticated' as const,
    operation: null,
    error: null,
  })),
  on(AuthActions.profileIdentityUpdated, (state, { username }) => state.currentUser
    ? { ...state, currentUser: { ...state.currentUser, username } }
    : state),
  on(AuthActions.logoutRequested, (state) => ({
    ...state,
    status: 'loading' as const,
    operation: 'logout' as const,
    error: null,
  })),
  on(AuthActions.logoutSucceeded, (state) => ({
    ...state,
    currentUser: null,
    status: 'unauthenticated' as const,
    operation: null,
    error: null,
    sessionRestored: true,
  })),
);

export const authFeature = createFeature({ name: 'auth', reducer: authReducer });
