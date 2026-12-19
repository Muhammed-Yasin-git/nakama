import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { concatLatestFrom } from '@ngrx/operators';
import { filter, map, tap } from 'rxjs';
import { UserScopedPersistenceService } from '../../../core/services/user-scoped-persistence.service';
import { AuthActions } from '../../auth/state/auth.actions';
import { CartActions } from './cart.actions';
import { selectAllCartItems, selectCartUserId } from './cart.selectors';
import { selectCartNotice } from './cart.selectors';
import { NotificationService } from '../../../shared/notifications/notification.service';

@Injectable()
export class CartEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly persistence = inject(UserScopedPersistenceService);
  private readonly notifications = inject(NotificationService);

  readonly restoreForUser$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.sessionRestored, AuthActions.loginSucceeded, AuthActions.registrationSucceeded),
    map(({ user }) => user),
    map((user) => {
      const userId = user?.id ?? null;
      return CartActions.userScopeLoaded({
        userId,
        items: userId ? this.persistence.loadCart(userId) : [],
      });
    }),
  ));

  readonly persistChanges$ = createEffect(() => this.actions$.pipe(
    ofType(CartActions.addProductRequested, CartActions.quantityChanged, CartActions.itemRemoved, CartActions.cartCleared),
    concatLatestFrom(() => [this.store.select(selectCartUserId), this.store.select(selectAllCartItems)]),
    filter(([, userId]) => userId !== null),
    map(([, userId, items]) => {
      if (!userId) return CartActions.persistenceFailed();
      try {
        return this.persistence.saveCart(userId, items)
          ? CartActions.persistenceSucceeded()
          : CartActions.persistenceFailed();
      } catch {
        return CartActions.persistenceFailed();
      }
    }),
  ));

  readonly notifyAddResult$ = createEffect(() => this.actions$.pipe(
    ofType(CartActions.addProductRequested),
    concatLatestFrom(() => this.store.select(selectCartNotice)),
    tap(([{ product, quantity = 1 }, notice]) => {
      if (notice === 'added') this.notifications.show('success', `${product.title} added to your cart${quantity > 1 ? ` · ${quantity} copies` : ''}.`);
      else if (notice === 'quantity-limited') this.notifications.show('warning', 'The quantity was limited by stock or the five-unit maximum.');
      else if (notice === 'out-of-stock') this.notifications.show('error', 'This volume is currently out of stock.');
    }),
  ), { dispatch: false });

  readonly notifyCartChanges$ = createEffect(() => this.actions$.pipe(
    ofType(CartActions.itemRemoved, CartActions.persistenceFailed),
    tap((action) => {
      if (action.type === CartActions.itemRemoved.type) this.notifications.show('information', 'Volume removed from your cart.');
      else this.notifications.show('warning', 'Your cart changed, but browser storage could not save the update.');
    }),
  ), { dispatch: false });
}
