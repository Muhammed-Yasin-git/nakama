import { createSelector } from '@ngrx/store';
import { profileFeature } from './profile.reducer';

export const selectProfileState = profileFeature.selectProfileState;
export const selectCustomerProfile = profileFeature.selectProfile;
export const selectProfileStatus = profileFeature.selectStatus;
export const selectProfileError = profileFeature.selectError;
export const selectProfileLoading = createSelector(selectProfileStatus, (status) => status === 'loading');
export const selectProfileSaving = createSelector(selectProfileStatus, (status) => status === 'saving' || status === 'uploading-photo');
