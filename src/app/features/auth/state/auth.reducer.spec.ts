import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../../../core/interfaces/user.interface';
import { AuthActions } from './auth.actions';
import { authReducer, initialAuthState } from './auth.reducer';

const reader: AuthenticatedUser = { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' };

describe('authReducer', () => {
  it('tracks session restoration without storing credential material', () => {
    const state = authReducer(initialAuthState, AuthActions.sessionRestored({ user: reader }));
    expect(state.currentUser).toEqual(reader);
    expect(state.status).toBe('authenticated');
    expect(state.sessionRestored).toBe(true);
    expect(state).not.toHaveProperty('password');
    expect(state.currentUser).not.toHaveProperty('passwordHash');
  });

  it('tracks login loading and safe error state', () => {
    const loading = authReducer(initialAuthState, AuthActions.loginRequested({ email: 'reader@example.com', password: 'secret' }));
    expect(loading).toMatchObject({ status: 'loading', operation: 'login' });
    expect(loading).not.toHaveProperty('password');

    const failed = authReducer(loading, AuthActions.loginFailed({ error: { code: 'invalid-credentials' } }));
    expect(failed).toMatchObject({ status: 'error', error: { code: 'invalid-credentials' } });
  });

  it('clears the current user on logout but preserves the restored-session marker', () => {
    const authenticated = authReducer(initialAuthState, AuthActions.sessionRestored({ user: reader }));
    const loggedOut = authReducer(authenticated, AuthActions.logoutSucceeded());
    expect(loggedOut.currentUser).toBeNull();
    expect(loggedOut.status).toBe('unauthenticated');
    expect(loggedOut.sessionRestored).toBe(true);
  });
});
