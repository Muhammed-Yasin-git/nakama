import { TestBed } from '@angular/core/testing';
import type { Action } from '@ngrx/store';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { firstValueFrom, of, Subject, take } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomerProfile, ProfileUpdate } from '../../../core/interfaces/user.interface';
import { ProfileService } from '../../../core/services/profile.service';
import type { AuthenticatedUser } from '../../../core/interfaces/user.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { selectCurrentUser } from '../../auth/state/auth.selectors';
import { ProfileActions } from './profile.actions';
import { ProfileEffects } from './profile.effects';

describe('ProfileEffects', () => {
  let actions$: Subject<Action>;
  let effects: ProfileEffects;
  let service: { getProfile: ReturnType<typeof vi.fn>; updateProfile: ReturnType<typeof vi.fn>; updateProfilePhoto: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    actions$ = new Subject<Action>();
    service = { getProfile: vi.fn(), updateProfile: vi.fn(), updateProfilePhoto: vi.fn() };
    TestBed.configureTestingModule({ providers: [
      ProfileEffects,
      provideMockActions(() => actions$),
      provideMockStore({ selectors: [{ selector: selectCurrentUser, value: user }] }),
      { provide: ProfileService, useValue: service },
    ] });
    effects = TestBed.inject(ProfileEffects);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('loads the current profile through ProfileService', async () => {
    service.getProfile.mockReturnValue(of(profile));
    const result = firstValueFrom(effects.loadProfile$.pipe(take(1)));
    actions$.next(ProfileActions.loadRequested());
    await expect(result).resolves.toEqual(ProfileActions.loadSucceeded({ profile }));
    expect(service.getProfile).toHaveBeenCalledWith('reader-a');
  });

  it('synchronizes only the updated display name with Auth state', async () => {
    const updates: ProfileUpdate = { username: 'NewReader', mobileNumber: '' };
    service.updateProfile.mockReturnValue(of({ ...profile, username: updates.username }));
    const result = firstValueFrom(effects.updateProfile$.pipe(take(1)));
    actions$.next(ProfileActions.updateRequested({ update: updates }));
    await expect(result).resolves.toEqual(ProfileActions.updateSucceeded({ profile: { ...profile, username: 'NewReader' } }));

    const identityResult = firstValueFrom(effects.syncAuthIdentity$.pipe(take(1)));
    actions$.next(ProfileActions.updateSucceeded({ profile: { ...profile, username: 'NewReader' } }));
    await expect(identityResult).resolves.toEqual(AuthActions.profileIdentityUpdated({ username: 'NewReader' }));
  });

  it('persists profile photos against the authenticated user record', async () => {
    const updated = { ...profile, profilePhoto: 'data:image/jpeg;base64,small' };
    service.updateProfilePhoto.mockReturnValue(of(updated));
    const result = firstValueFrom(effects.updateProfilePhoto$.pipe(take(1)));
    actions$.next(ProfileActions.photoUpdateRequested({ profilePhoto: updated.profilePhoto! }));
    await expect(result).resolves.toEqual(ProfileActions.photoUpdateSucceeded({ profile: updated }));
    expect(service.updateProfilePhoto).toHaveBeenCalledWith('reader-a', updated.profilePhoto);
  });
});

const user: AuthenticatedUser = { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' };
const profile: CustomerProfile = { ...user, mobileNumber: '', createdAt: '2026-01-01T00:00:00.000Z', profilePhoto: null };
