import { describe, expect, it } from 'vitest';
import { AuthActions } from './auth.actions';

describe('AuthActions', () => {
  it('creates typed login requests', () => {
    expect(AuthActions.loginRequested({ email: 'reader@example.com', password: 'secret' })).toEqual({
      type: '[Authentication] Login Requested',
      email: 'reader@example.com',
      password: 'secret',
    });
  });

  it('keeps logout and session restoration events independent of credentials', () => {
    expect(AuthActions.restoreSessionRequested()).toEqual({ type: '[Authentication] Restore Session Requested' });
    expect(AuthActions.logoutRequested()).toEqual({ type: '[Authentication] Logout Requested' });
  });
});
