import { TestBed } from '@angular/core/testing';
import type { Action } from '@ngrx/store';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { firstValueFrom, of, Subject, take, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Address } from '../../../core/interfaces/address.interface';
import { AddressService } from '../../../core/services/address.service';
import type { AuthenticatedUser } from '../../../core/interfaces/user.interface';
import { AuthActions } from '../../auth/state/auth.actions';
import { selectCurrentUser } from '../../auth/state/auth.selectors';
import { AddressesActions } from './addresses.actions';
import { AddressesEffects } from './addresses.effects';
import { selectAddressEntities } from './addresses.selectors';

describe('AddressesEffects', () => {
  let actions$: Subject<Action>;
  let effects: AddressesEffects;
  let service: { getForUser: ReturnType<typeof vi.fn>; createForUser: ReturnType<typeof vi.fn>; updateForUser: ReturnType<typeof vi.fn>; deleteForUser: ReturnType<typeof vi.fn>; setDefaultForUser: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    actions$ = new Subject<Action>();
    service = {
      getForUser: vi.fn(), createForUser: vi.fn(), updateForUser: vi.fn(), deleteForUser: vi.fn(), setDefaultForUser: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [
      AddressesEffects,
      provideMockActions(() => actions$),
      provideMockStore({ selectors: [
        { selector: selectCurrentUser, value: user },
        { selector: selectAddressEntities, value: { 'address-a': address('address-a', 'reader-a') } },
      ] }),
      { provide: AddressService, useValue: service },
    ] });
    effects = TestBed.inject(AddressesEffects);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('loads addresses for the authenticated user through the service', async () => {
    service.getForUser.mockReturnValue(of([address('address-a', 'reader-a')]));
    const result = firstValueFrom(effects.loadAddresses$.pipe(take(1)));
    actions$.next(AddressesActions.loadRequested());
    await expect(result).resolves.toEqual(AddressesActions.loadSucceeded({ userId: 'reader-a', addresses: [address('address-a', 'reader-a')] }));
    expect(service.getForUser).toHaveBeenCalledWith('reader-a');
  });

  it('rejects a mutation when the address does not belong to the authenticated user', async () => {
    const result = firstValueFrom(effects.deleteAddress$.pipe(take(1)));
    actions$.next(AddressesActions.deleteRequested({ addressId: 'foreign-address' }));
    await expect(result).resolves.toEqual(AddressesActions.mutationFailed({ message: 'This address is not available in your account.' }));
    expect(service.deleteForUser).not.toHaveBeenCalled();
  });

  it('converts API errors into a typed load failure', async () => {
    service.getForUser.mockReturnValue(throwError(() => new Error('offline')));
    const result = firstValueFrom(effects.loadAddresses$.pipe(take(1)));
    actions$.next(AddressesActions.loadRequested());
    await expect(result).resolves.toEqual(AddressesActions.loadFailed({ message: 'Your address could not be saved. Please try again.' }));
  });

  it('cancels an in-flight address response when the account changes', async () => {
    const response = new Subject<Address[]>();
    service.getForUser.mockReturnValue(response);
    let emitted = false;
    const subscription = effects.loadAddresses$.subscribe(() => emitted = true);
    actions$.next(AddressesActions.loadRequested());
    actions$.next(AuthActions.logoutRequested());
    response.next([address('address-a', 'reader-a')]);
    expect(emitted).toBe(false);
    subscription.unsubscribe();
  });
});

const user: AuthenticatedUser = { id: 'reader-a', username: 'Reader', email: 'reader@example.com', role: 'customer' };

function address(id: string, userId: string): Address {
  return {
    id, userId, label: 'home', recipientName: 'Reader', mobileNumber: '9000000000', addressLine1: '12 Manga House',
    addressLine2: 'Story Street', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  };
}
