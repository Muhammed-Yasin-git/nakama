
import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { concatLatestFrom } from '@ngrx/operators';
import { filter, map, tap } from 'rxjs';

import { UserScopedPersistenceService } from '../../../core/services/user-scoped-persistence.service';
import { AuthActions } from '../../auth/state/auth.actions';
import { WishlistActions } from './wishlist.actions';
import {
  selectAllWishlistProductIds,
  selectWishlistUserId
} from './wishlist.selectors';
import { NotificationService } from '../../../shared/notifications/notification.service';

@Injectable()
export class WishlistEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly persistence = inject(UserScopedPersistenceService);
  private readonly notifications = inject(NotificationService);

  // Restore wishlist when a user logs in or their session is restored.
  readonly restoreForUser$ = createEffect(() =>
    this.actions$.pipe(
      ofType(
        AuthActions.sessionRestored,
        AuthActions.loginSucceeded,
        AuthActions.registrationSucceeded
      ),
      map(({ user }) => user),
      map((user) => {
        const userId = user?.id ?? null;

        return WishlistActions.userScopeLoaded({
          userId,
          productIds: userId
            ? this.persistence.loadWishlist(userId)
            : []
        });
      })
    )
  );

  // Persist wishlist changes, including clearing the entire wishlist.
  readonly persistChanges$ = createEffect(() =>
    this.actions$.pipe(
      ofType(
        WishlistActions.productToggled,
        WishlistActions.productRemoved,
        WishlistActions.allProductsCleared
      ),
      concatLatestFrom(() => [
        this.store.select(selectWishlistUserId),
        this.store.select(selectAllWishlistProductIds)
      ]),
      filter(([, userId]) => userId !== null),
      map(([, userId, productIds]) => {
        if (!userId) {
          return WishlistActions.persistenceFailed();
        }

        try {
          const saved = this.persistence.saveWishlist(
            userId,
            productIds
          );

          return saved
            ? WishlistActions.persistenceSucceeded()
            : WishlistActions.persistenceFailed();

        } catch {
          return WishlistActions.persistenceFailed();
        }
      })
    )
  );

  // Notify users when wishlist products are added or removed.
  readonly notifyWishlistChanges$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(
          WishlistActions.productToggled,
          WishlistActions.productRemoved
        ),
        concatLatestFrom(() =>
          this.store.select(selectAllWishlistProductIds)
        ),
        tap(([{ productId }, ids]) => {
          this.notifications.show(
            'success',
            ids.includes(productId)
              ? 'Added to your wishlist.'
              : 'Removed from your wishlist.'
          );
        })
      ),
    { dispatch: false }
  );

  // Notify users when wishlist persistence fails.
  readonly notifyWishlistPersistenceFailure$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(WishlistActions.persistenceFailed),
        tap(() => {
          this.notifications.show(
            'warning',
            'Your wishlist changed, but browser storage could not save the update.'
          );
        })
      ),
    { dispatch: false }
  );
}
