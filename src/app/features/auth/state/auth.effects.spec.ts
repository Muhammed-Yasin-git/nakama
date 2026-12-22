import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import type { Action } from '@ngrx/store';
import { firstValueFrom, of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../../../core/interfaces/user.interface';
import { AuthService, InvalidCredentialsError, RegistrationConflictError } from '../../../core/services/auth.service';
import { AuthActions } from './auth.actions';
import { AuthEffects } from './auth.effects';

describe('AuthEffects', () => {
  let actions: Subject<Action>;
  let effects: AuthEffects;
  let authService: {
    restoreSession: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
    clearSession: ReturnType<typeof vi.fn>;
  };

  const reader: AuthenticatedUser = { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' };

  beforeEach(() => {
    actions = new Subject<Action>();
    authService = {
      restoreSession: vi.fn(() => of(reader)),
      login: vi.fn(() => of(reader)),
      register: vi.fn(() => of(reader)),
      clearSession: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        AuthEffects,
        provideMockActions(() => actions.asObservable()),
        { provide: AuthService, useValue: authService },
      ],
    });
    effects = TestBed.inject(AuthEffects);
  });

  it('restores the safe session user from the session boundary', async () => {
    const result = firstValueFrom(effects.restoreSession$);
    actions.next(AuthActions.restoreSessionRequested());

    expect(await result).toEqual(AuthActions.sessionRestored({ user: reader }));
  });

  it('emits login success with only the safe user profile', async () => {
    const result = firstValueFrom(effects.login$);
    actions.next(AuthActions.loginRequested({ email: reader.email, password: 'never-in-state' }));

    expect(await result).toEqual(AuthActions.loginSucceeded({ user: reader }));
    expect(JSON.stringify(await result)).not.toContain('never-in-state');
  });

  it('maps login and registration errors into safe typed errors', async () => {
    authService.login.mockReturnValueOnce(throwError(() => new InvalidCredentialsError()));
    const loginResult = firstValueFrom(effects.login$);
    actions.next(AuthActions.loginRequested({ email: reader.email, password: 'secret' }));
    expect(await loginResult).toEqual(AuthActions.loginFailed({ error: { code: 'invalid-credentials' } }));

    authService.register.mockReturnValueOnce(throwError(() => new RegistrationConflictError('email')));
    const registrationResult = firstValueFrom(effects.register$);
    actions.next(AuthActions.registrationRequested({ username: 'Reader', email: reader.email, password: 'secret' }));
    expect(await registrationResult).toEqual(
      AuthActions.registrationFailed({ error: { code: 'registration-conflict', field: 'email' } }),
    );

    authService.login.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })));
    const serverResult = firstValueFrom(effects.login$);
    actions.next(AuthActions.loginRequested({ email: reader.email, password: 'secret' }));
    expect(await serverResult).toEqual(AuthActions.loginFailed({ error: { code: 'server-unavailable' } }));
  });

  it('clears the authentication session during logout', async () => {
    const result = firstValueFrom(effects.logout$);
    actions.next(AuthActions.logoutRequested());

    expect(await result).toEqual(AuthActions.logoutSucceeded());
    expect(authService.clearSession).toHaveBeenCalledOnce();
  });
});
