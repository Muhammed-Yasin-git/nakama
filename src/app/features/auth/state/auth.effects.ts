import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, of, switchMap, tap } from 'rxjs';
import {
  AuthService,
  InvalidCredentialsError,
  RegistrationConflictError,
} from '../../../core/services/auth.service';
import { AuthActions } from './auth.actions';
import type { AuthError } from './auth.state';
import { NotificationService } from '../../../shared/notifications/notification.service';

@Injectable()
export class AuthEffects {
  private readonly actions$ = inject(Actions);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  readonly restoreSession$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.restoreSessionRequested),
    switchMap(() => this.authService.restoreSession()),
    map((user) => AuthActions.sessionRestored({ user })),
  ));

  readonly login$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.loginRequested),
    exhaustMap(({ email, password }) => this.authService.login(email, password).pipe(
      map((user) => AuthActions.loginSucceeded({ user })),
      catchError((error: unknown) => of(AuthActions.loginFailed({ error: toAuthError(error) }))),
    )),
  ));

  readonly register$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.registrationRequested),
    exhaustMap(({ username, email, password }) =>
      this.authService.register(username, email, password).pipe(
        map((user) => AuthActions.registrationSucceeded({ user })),
        catchError((error: unknown) => of(AuthActions.registrationFailed({ error: toAuthError(error) }))),
      ),
    ),
  ));

  readonly logout$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.logoutRequested),
    tap(() => this.authService.clearSession()),
    map(() => AuthActions.logoutSucceeded()),
  ));

  readonly notifyAuth$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.loginSucceeded, AuthActions.registrationSucceeded),
    tap((action) => this.notifications.show('success', action.type === AuthActions.loginSucceeded.type
      ? 'Welcome back to NAKAMA.'
      : 'Your NAKAMA account is ready.')),
  ), { dispatch: false });

  readonly notifyAuthFailure$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.loginFailed, AuthActions.registrationFailed),
    tap(({ error }) => this.notifications.show('error', authFailureMessage(error))),
  ), { dispatch: false });
}

function authFailureMessage(error: AuthError): string {
  if (error.code === 'invalid-credentials') return 'Email or password is incorrect.';
  if (error.code === 'registration-conflict') return `This ${error.field} is already registered.`;
  if (error.code === 'server-unavailable') return 'The local sign-in server is unavailable.';
  return 'Authentication could not be completed. Please try again.';
}

function toAuthError(error: unknown): AuthError {
  if (error instanceof InvalidCredentialsError) return { code: 'invalid-credentials' };
  if (error instanceof RegistrationConflictError) {
    return { code: 'registration-conflict', field: error.field };
  }
  if (error instanceof HttpErrorResponse && error.status === 0) return { code: 'server-unavailable' };
  return { code: 'request-failed' };
}
