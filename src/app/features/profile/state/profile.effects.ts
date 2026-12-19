import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { concatLatestFrom } from '@ngrx/operators';
import { catchError, exhaustMap, map, Observable, of, takeUntil, tap } from 'rxjs';
import { ProfileService } from '../../../core/services/profile.service';
import { AuthActions } from '../../auth/state/auth.actions';
import { selectCurrentUser } from '../../auth/state/auth.selectors';
import { ProfileActions } from './profile.actions';
import { NotificationService } from '../../../shared/notifications/notification.service';

@Injectable()
export class ProfileEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly profileService = inject(ProfileService);
  private readonly notifications = inject(NotificationService);

  readonly loadProfile$ = createEffect(() => this.actions$.pipe(
    ofType(ProfileActions.loadRequested),
    concatLatestFrom(() => this.store.select(selectCurrentUser)),
    exhaustMap(([, user]) => user
      ? this.profileService.getProfile(user.id).pipe(
          takeUntil(this.sessionChanged$()),
          map((profile) => ProfileActions.loadSucceeded({ profile })),
          catchError((error: unknown) => of(ProfileActions.loadFailed({ message: profileErrorMessage(error) }))),
        )
      : of(ProfileActions.loadFailed({ message: 'Sign in to view your profile.' }))),
  ));

  readonly updateProfile$ = createEffect(() => this.actions$.pipe(
    ofType(ProfileActions.updateRequested),
    concatLatestFrom(() => this.store.select(selectCurrentUser)),
    exhaustMap(([{ update }, user]) => user
      ? this.profileService.updateProfile(user.id, update).pipe(
          takeUntil(this.sessionChanged$()),
          map((profile) => ProfileActions.updateSucceeded({ profile })),
          catchError((error: unknown) => of(ProfileActions.updateFailed({ message: profileErrorMessage(error) }))),
        )
      : of(ProfileActions.updateFailed({ message: 'Sign in to update your profile.' }))),
  ));

  readonly updateProfilePhoto$ = createEffect(() => this.actions$.pipe(
    ofType(ProfileActions.photoUpdateRequested),
    concatLatestFrom(() => this.store.select(selectCurrentUser)),
    exhaustMap(([{ profilePhoto }, user]) => user
      ? this.profileService.updateProfilePhoto(user.id, profilePhoto).pipe(
          takeUntil(this.sessionChanged$()),
          map((profile) => ProfileActions.photoUpdateSucceeded({ profile })),
          catchError((error: unknown) => of(ProfileActions.photoUpdateFailed({ message: profileErrorMessage(error) }))),
        )
      : of(ProfileActions.photoUpdateFailed({ message: 'Sign in to update your profile photo.' }))),
  ));

  readonly syncAuthIdentity$ = createEffect(() => this.actions$.pipe(
    ofType(ProfileActions.updateSucceeded),
    map(({ profile }) => AuthActions.profileIdentityUpdated({ username: profile.username })),
  ));

  readonly notifyProfileChanges$ = createEffect(() => this.actions$.pipe(
    ofType(ProfileActions.updateSucceeded, ProfileActions.photoUpdateSucceeded),
    map((action) => action.type === ProfileActions.updateSucceeded.type ? 'Profile updated.' : 'Profile photo updated.'),
    tap((message) => this.notifications.show('success', message)),
  ), { dispatch: false });

  readonly notifyProfileFailure$ = createEffect(() => this.actions$.pipe(
    ofType(ProfileActions.updateFailed, ProfileActions.photoUpdateFailed),
    tap(({ message }) => this.notifications.show('error', message)),
  ), { dispatch: false });

  private sessionChanged$(): Observable<unknown> {
    return this.actions$.pipe(ofType(
      AuthActions.logoutRequested,
      AuthActions.loginRequested,
      AuthActions.loginSucceeded,
      AuthActions.registrationRequested,
      AuthActions.registrationSucceeded,
      AuthActions.sessionRestored,
      AuthActions.restoreSessionRequested,
    ));
  }
}

function profileErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 0) return 'The local profile server is unavailable. Start JSON Server and try again.';
  if (error instanceof HttpErrorResponse && error.status === 404) return 'This account could not be found.';
  return 'Your profile could not be saved. Please try again.';
}
