import { describe, expect, it } from 'vitest';
import type { AuthState } from './auth.state';
import {
  selectAuthError,
  selectAuthLoading,
  selectAuthStatus,
  selectCurrentUser,
  selectIsAuthenticated,
  selectSessionRestored,
} from './auth.selectors';

describe('auth selectors', () => {
  const auth: AuthState = {
    currentUser: { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' },
    status: 'loading',
    operation: 'login',
    error: null,
    sessionRestored: true,
  };

  it('selects authenticated user and operation status', () => {
    const state = { auth };
    expect(selectCurrentUser(state)).toEqual(auth.currentUser);
    expect(selectIsAuthenticated(state)).toBe(true);
    expect(selectAuthStatus(state)).toBe('loading');
    expect(selectAuthLoading(state)).toBe(true);
    expect(selectSessionRestored(state)).toBe(true);
    expect(selectAuthError(state)).toBeNull();
  });
});
