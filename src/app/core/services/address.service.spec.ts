import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Address, AddressInput } from '../interfaces/address.interface';
import type { User } from '../interfaces/user.interface';
import { AddressService } from './address.service';

describe('AddressService with user-embedded addresses', () => {
  let service: AddressService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AddressService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('loads addresses from only the requested user record', () => {
    let loaded: Address[] = [];
    service.getForUser('reader-a').subscribe((addresses) => loaded = addresses);
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', [address('reader-a', 'saved-address')]));
    expect(loaded).toHaveLength(1);
    expect(loaded[0].userId).toBe('reader-a');
  });

  it('allows a user with zero addresses to create the first default address', async () => {
    const operation = firstValueFrom(service.createForUser('reader-a', input()));
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', []));
    const save = http.expectOne('http://localhost:3000/users/reader-a');
    expect(save.request.method).toBe('PATCH');
    expect(save.request.body.addresses).toHaveLength(1);
    expect(save.request.body.addresses[0]).toMatchObject({ ...input(), id: expect.any(String), userId: 'reader-a', isDefault: true });
    save.flush(user('reader-a', save.request.body.addresses));
    await expect(operation).resolves.toMatchObject({ userId: 'reader-a', isDefault: true });
  });

  it('allows a user with one address to add a second and unsets the previous default', async () => {
    const existing = address('reader-a', 'first', true);
    const operation = firstValueFrom(service.createForUser('reader-a', { ...input(), isDefault: true }));
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', [existing]));
    const save = http.expectOne('http://localhost:3000/users/reader-a');
    const savedAddresses = save.request.body.addresses as Address[];
    expect(savedAddresses).toHaveLength(2);
    expect(savedAddresses.find((item) => item.id === 'first')?.isDefault).toBe(false);
    expect(savedAddresses.at(-1)?.isDefault).toBe(true);
    save.flush(user('reader-a', savedAddresses));
    await expect(operation).resolves.toMatchObject({ isDefault: true });
  });

  it('blocks adding a third address in the service', async () => {
    const operation = firstValueFrom(service.createForUser('reader-a', input()));
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', [address('reader-a', 'one'), address('reader-a', 'two')]));
    await expect(operation).rejects.toThrow('up to two addresses');
    http.expectNone('http://localhost:3000/users/reader-a');
  });

  it('updates an embedded address while preserving its identity and ownership', async () => {
    const existing = address('reader-a', 'saved-address');
    const updatedInput = { ...input(), label: 'work' as const, recipientName: 'New name' };
    const operation = firstValueFrom(service.updateForUser('reader-a', existing.id, updatedInput));
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', [existing]));
    const save = http.expectOne('http://localhost:3000/users/reader-a');
    expect(save.request.body.addresses[0]).toMatchObject({ id: existing.id, userId: 'reader-a', ...updatedInput });
    save.flush(user('reader-a', save.request.body.addresses));
    await expect(operation).resolves.toMatchObject({ id: existing.id, userId: 'reader-a', ...updatedInput });
  });

  it('deletes an address and allows a later replacement because the saved array is shorter', async () => {
    const existing = address('reader-a', 'remove-me');
    const deletion = firstValueFrom(service.deleteForUser('reader-a', existing.id));
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', [existing]));
    const save = http.expectOne('http://localhost:3000/users/reader-a');
    expect(save.request.body.addresses).toEqual([]);
    save.flush(user('reader-a', []));
    await expect(deletion).resolves.toBeUndefined();

    const addition = firstValueFrom(service.createForUser('reader-a', input()));
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', []));
    const replacement = http.expectOne('http://localhost:3000/users/reader-a');
    replacement.flush(user('reader-a', replacement.request.body.addresses));
    await expect(addition).resolves.toMatchObject({ userId: 'reader-a' });
  });

  it('sets exactly one default in one user-record update', async () => {
    const values = [address('reader-a', 'first', true), address('reader-a', 'second', false)];
    const operation = firstValueFrom(service.setDefaultForUser('reader-a', 'second'));
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', values));
    const save = http.expectOne('http://localhost:3000/users/reader-a');
    expect(save.request.body.addresses.map((item: Address) => item.isDefault)).toEqual([false, true]);
    save.flush(user('reader-a', save.request.body.addresses));
    await expect(operation).resolves.toHaveLength(2);
  });

  it('does not mutate a record when the address ID is not owned by that user', async () => {
    const operation = firstValueFrom(service.deleteForUser('reader-a', 'foreign-address'));
    http.expectOne('http://localhost:3000/users/reader-a').flush(user('reader-a', [address('reader-a', 'owned-address')]));
    await expect(operation).rejects.toThrow('Address not found for this account.');
    http.expectNone('http://localhost:3000/users/reader-a');
  });
});

function input(): AddressInput {
  return {
    label: 'home', recipientName: 'Reader', mobileNumber: '9876543210', addressLine1: '12 Manga House',
    addressLine2: 'Story Street', landmark: '', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', isDefault: false,
  };
}
function address(userId: string, id: string, isDefault = false): Address {
  return { ...input(), id, userId, isDefault, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
}
function user(id: string, addresses: Address[]): User {
  return { id, username: 'Reader', email: `${id}@example.com`, passwordHash: 'not-used', createdAt: '2026-01-01T00:00:00.000Z', addresses };
}
