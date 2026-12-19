
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import type { Address, AddressInput } from '../interfaces/address.interface';
import type { User } from '../interfaces/user.interface';

export const MAX_SAVED_ADDRESSES = 2;

@Injectable({ providedIn: 'root' })
export class AddressService {
  private readonly http = inject(HttpClient);

  getForUser(userId: string): Observable<Address[]> {
    return this.getUser(userId).pipe(
      map((user) => ownedAddresses(user, userId)),
    );
  }

  createForUser(userId: string, input: AddressInput): Observable<Address> {
    return this.getForUser(userId).pipe(
      switchMap((addresses) => {
        if (addresses.length >= MAX_SAVED_ADDRESSES) {
          return throwError(
            () => new Error(
              'You can save up to two addresses. Edit or remove one to add a replacement.',
            ),
          );
        }

        const timestamp = new Date().toISOString();

        const address: Address = {
          ...input,
          isDefault: addresses.length === 0 || input.isDefault,
          id: globalThis.crypto.randomUUID(),
          userId,
          createdAt: timestamp,
          updatedAt: timestamp,
        };

        const next = normalizeDefaults(
          [...addresses, address],
          address.isDefault ? address.id : undefined,
        );

        return this.saveAddresses(userId, next).pipe(
          map((saved) => saved.find((entry) => entry.id === address.id)!),
        );
      }),
    );
  }

  updateForUser(
    userId: string,
    addressId: string,
    input: AddressInput,
  ): Observable<Address> {
    return this.getForUser(userId).pipe(
      switchMap((addresses) => {
        const current = addresses.find(
          (address) =>
            address.id === addressId && address.userId === userId,
        );

        if (!current) {
          return throwError(
            () => new Error('Address not found for this account.'),
          );
        }

        const updated: Address = {
          ...current,
          ...input,
          // Preserve default status when editing the current default address.
          isDefault: current.isDefault || input.isDefault,
          userId,
          updatedAt: new Date().toISOString(),
        };

        const next = normalizeDefaults(
          addresses.map((address) =>
            address.id === addressId ? updated : address,
          ),
          input.isDefault ? addressId : undefined,
        );

        return this.saveAddresses(userId, next).pipe(
          map((saved) => saved.find((entry) => entry.id === addressId)!),
        );
      }),
    );
  }

  deleteForUser(userId: string, addressId: string): Observable<Address[]> {
    return this.getForUser(userId).pipe(
      switchMap((addresses) => {
        const addressToDelete = addresses.find(
          (address) =>
            address.id === addressId && address.userId === userId,
        );

        if (!addressToDelete) {
          return throwError(
            () => new Error('Address not found for this account.'),
          );
        }

        const remainingAddresses = addresses.filter(
          (address) => address.id !== addressId,
        );

        // If the deleted address was the default,
        // automatically make the first remaining address default.
        const next = normalizeDefaults(
          remainingAddresses,
          addressToDelete.isDefault && remainingAddresses.length > 0
            ? remainingAddresses[0].id
            : undefined,
        );

        return this.saveAddresses(userId, next);
      }),
    );
  }

  setDefaultForUser(
    userId: string,
    addressId: string,
  ): Observable<Address[]> {
    return this.getForUser(userId).pipe(
      switchMap((addresses) => {
        const exists = addresses.some(
          (address) =>
            address.id === addressId && address.userId === userId,
        );

        if (!exists) {
          return throwError(
            () => new Error('Address not found for this account.'),
          );
        }

        return this.saveAddresses(
          userId,
          normalizeDefaults(addresses, addressId),
        );
      }),
    );
  }

  private getUser(userId: string): Observable<User> {
    return this.http.get<User>(
      `${API_BASE_URL}/users/${encodeURIComponent(userId)}`,
    );
  }

  private saveAddresses(
    userId: string,
    addresses: Address[],
  ): Observable<Address[]> {
    return this.http
      .patch<User>(
        `${API_BASE_URL}/users/${encodeURIComponent(userId)}`,
        { addresses },
      )
      .pipe(
        map((user) => ownedAddresses(user, userId)),
      );
  }
}

function ownedAddresses(user: User, userId: string): Address[] {
  if (user.id !== userId) {
    return [];
  }

  return (user.addresses ?? [])
    .map((address) => ({ ...address, userId }))
    .filter((address) => address.userId === userId);
}

function normalizeDefaults(
  addresses: Address[],
  preferredId?: string,
): Address[] {
  if (preferredId) {
    return addresses.map((address) => ({
      ...address,
      isDefault: address.id === preferredId,
    }));
  }

  let defaultSeen = false;

  return addresses.map((address) => {
    if (!address.isDefault) {
      return address;
    }

    if (!defaultSeen) {
      defaultSeen = true;
      return address;
    }

    return {
      ...address,
      isDefault: false,
    };
  });
}
