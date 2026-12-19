import { createSelector } from '@ngrx/store';
import { authFeature } from './auth.reducer';

export const selectCurrentUser = authFeature.selectCurrentUser;
export const selectAuthStatus = authFeature.selectStatus;
export const selectAuthOperation = authFeature.selectOperation;
export const selectAuthError = authFeature.selectError;
export const selectSessionRestored = authFeature.selectSessionRestored;
export const selectIsAuthenticated = createSelector(selectCurrentUser, (user) => user !== null);
export const selectAuthLoading = createSelector(selectAuthStatus, (status) => status === 'loading');
