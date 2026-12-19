
import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { concatLatestFrom } from '@ngrx/operators';
import {
  catchError,
  exhaustMap,
  map,
  Observable,
  of,
  takeUntil,
  tap,
} from 'rxjs';

import { AddressService } from '../../../core/services/address.service';
import { AuthActions } from '../../auth/state/auth.actions';
import { selectCurrentUser } from '../../auth/state/auth.selectors';
import { NotificationService } from '../../../shared/notifications/notification.service';
import { AddressesActions } from './addresses.actions';
import { selectAddressEntities } from './addresses.selectors';

@Injectable()
export class AddressesEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly addressService = inject(AddressService);
  private readonly notifications = inject(NotificationService);

  readonly loadAddresses$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.loadRequested),
      concatLatestFrom(() => this.store.select(selectCurrentUser)),
      exhaustMap(([, user]) =>
        user
          ? this.addressService.getForUser(user.id).pipe(
              takeUntil(this.sessionChanged$()),
              map((addresses) =>
                AddressesActions.loadSucceeded({
                  userId: user.id,
                  addresses,
                }),
              ),
              catchError((error: unknown) =>
                of(
                  AddressesActions.loadFailed({
                    message: addressErrorMessage(error),
                  }),
                ),
              ),
            )
          : of(
              AddressesActions.loadFailed({
                message: 'Sign in to view saved addresses.',
              }),
            ),
      ),
    ),
  );

  readonly createAddress$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.createRequested),
      concatLatestFrom(() => this.store.select(selectCurrentUser)),
      exhaustMap(([{ input }, user]) =>
        user
          ? this.addressService.createForUser(user.id, input).pipe(
              takeUntil(this.sessionChanged$()),
              map((address) =>
                AddressesActions.createSucceeded({ address }),
              ),
              catchError((error: unknown) =>
                of(
                  AddressesActions.mutationFailed({
                    message: addressErrorMessage(error),
                  }),
                ),
              ),
            )
          : of(
              AddressesActions.mutationFailed({
                message: 'Sign in to save an address.',
              }),
            ),
      ),
    ),
  );

  readonly updateAddress$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.updateRequested),
      concatLatestFrom(() => [
        this.store.select(selectCurrentUser),
        this.store.select(selectAddressEntities),
      ]),
      exhaustMap(([{ addressId, input }, user, addresses]) => {
        if (!user || addresses[addressId]?.userId !== user.id) {
          return of(
            AddressesActions.mutationFailed({
              message: 'This address is not available in your account.',
            }),
          );
        }

        return this.addressService
          .updateForUser(user.id, addressId, input)
          .pipe(
            takeUntil(this.sessionChanged$()),
            map((address) =>
              AddressesActions.updateSucceeded({ address }),
            ),
            catchError((error: unknown) =>
              of(
                AddressesActions.mutationFailed({
                  message: addressErrorMessage(error),
                }),
              ),
            ),
          );
      }),
    ),
  );

  readonly deleteAddress$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.deleteRequested),
      concatLatestFrom(() => [
        this.store.select(selectCurrentUser),
        this.store.select(selectAddressEntities),
      ]),
      exhaustMap(([{ addressId }, user, addresses]) => {
        if (!user || addresses[addressId]?.userId !== user.id) {
          return of(
            AddressesActions.mutationFailed({
              message: 'This address is not available in your account.',
            }),
          );
        }

        return this.addressService
          .deleteForUser(user.id, addressId)
          .pipe(
            takeUntil(this.sessionChanged$()),
            map((updatedAddresses) =>
              AddressesActions.deleteSucceeded({
                addressId,
                addresses: updatedAddresses,
              }),
            ),
            catchError((error: unknown) =>
              of(
                AddressesActions.mutationFailed({
                  message: addressErrorMessage(error),
                }),
              ),
            ),
          );
      }),
    ),
  );

  readonly setDefault$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AddressesActions.setDefaultRequested),
      concatLatestFrom(() => [
        this.store.select(selectCurrentUser),
        this.store.select(selectAddressEntities),
      ]),
      exhaustMap(([{ addressId }, user, addresses]) => {
        if (!user || addresses[addressId]?.userId !== user.id) {
          return of(
            AddressesActions.mutationFailed({
              message: 'This address is not available in your account.',
            }),
          );
        }

        return this.addressService
          .setDefaultForUser(user.id, addressId)
          .pipe(
            takeUntil(this.sessionChanged$()),
            map((updatedAddresses) =>
              AddressesActions.defaultSetSucceeded({
                addresses: updatedAddresses,
              }),
            ),
            catchError((error: unknown) =>
              of(
                AddressesActions.mutationFailed({
                  message: addressErrorMessage(error),
                }),
              ),
            ),
          );
      }),
    ),
  );

  readonly clearAfterLogout$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.logoutSucceeded),
      map(() => AddressesActions.stateCleared()),
    ),
  );

  readonly notifyAddressChanges$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(
          AddressesActions.createSucceeded,
          AddressesActions.updateSucceeded,
          AddressesActions.deleteSucceeded,
          AddressesActions.defaultSetSucceeded,
        ),
        map((action) => {
          if (action.type === AddressesActions.createSucceeded.type) {
            return 'Address saved.';
          }

          if (action.type === AddressesActions.updateSucceeded.type) {
            return 'Address updated.';
          }

          if (action.type === AddressesActions.deleteSucceeded.type) {
            return 'Address removed.';
          }

          return 'Default address updated.';
        }),
        tap((message) =>
          this.notifications.show('success', message),
        ),
      ),
    { dispatch: false },
  );

  readonly notifyAddressFailure$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AddressesActions.mutationFailed),
        tap(({ message }) =>
          this.notifications.show('error', message),
        ),
      ),
    { dispatch: false },
  );

  private sessionChanged$(): Observable<unknown> {
    return this.actions$.pipe(
      ofType(
        AuthActions.logoutRequested,
        AuthActions.loginRequested,
        AuthActions.restoreSessionRequested,
      ),
    );
  }
}

function addressErrorMessage(error: unknown): string {
  if (
    error instanceof HttpErrorResponse &&
    error.status === 0
  ) {
    return 'The local address server is unavailable. Start JSON Server and try again.';
  }

  if (
    error instanceof HttpErrorResponse &&
    error.status === 404
  ) {
    return 'This address could not be found.';
  }

  return error instanceof Error &&
    (error.message.includes('not found') ||
      error.message.includes('two addresses'))
    ? error.message
    : 'Your address could not be saved. Please try again.';
}
