import type { CustomerProfile } from '../../../core/interfaces/user.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { ProfileActions } from './profile.actions';
import { initialProfileState, profileReducer } from './profile.reducer';
import { selectCustomerProfile } from './profile.selectors';

describe('profileReducer', () => {
  it('stores only the safe customer profile contract', () => {
    const state = profileReducer(initialProfileState, ProfileActions.loadSucceeded({ profile: profile }));
    expect(selectCustomerProfile.projector(state)).toEqual(profile);
    expect(state.profile).not.toHaveProperty('passwordHash');
  });

  it('clears profile state when logout begins', () => {
    const loaded = profileReducer(initialProfileState, ProfileActions.loadSucceeded({ profile }));
    expect(profileReducer(loaded, AuthActions.logoutRequested())).toEqual(initialProfileState);
  });
});

const profile: CustomerProfile = {
  id: 'reader-a', username: 'Reader', email: 'reader@example.com', mobileNumber: '', createdAt: '2026-01-01T00:00:00.000Z', profilePhoto: null,
};
