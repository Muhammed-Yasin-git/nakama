import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideStore } from '@ngrx/store';
import type { AuthenticatedUser, User } from '../interfaces/user.interface';
import { AuthService, InvalidCredentialsError, RegistrationConflictError } from './auth.service';
import { authReducer } from '../../features/auth/state/auth.reducer';

describe('AuthService', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideStore({ auth: authReducer })],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    window.localStorage.removeItem('nakama-auth-session-v1');
    vi.restoreAllMocks();
  });

  it('rejects an existing username without posting a user', async () => {
    const result = firstValueFrom(service.register('NakamaFan', 'new@example.com', 'not-a-real-password'));
    httpTesting.expectOne('http://localhost:3000/users').flush([
      {
        id: 'existing-user',
        username: 'nakamafan',
        email: 'existing@example.com',
        passwordHash: 'demo-hash',
        createdAt: '2026-01-01T00:00:00.000Z',
      } satisfies User,
    ]);

    await expect(result).rejects.toMatchObject({ field: 'username' });
    httpTesting.expectNone((request) => request.method === 'POST');
  });

  it('rejects an email match without regard to case', async () => {
    const result = firstValueFrom(service.register('NewReader', 'Reader@Example.com', 'not-a-real-password'));
    httpTesting.expectOne('http://localhost:3000/users').flush([
      {
        id: 'existing-user',
        username: 'ExistingReader',
        email: 'reader@example.COM',
        passwordHash: 'demo-hash',
        createdAt: '2026-01-01T00:00:00.000Z',
      } satisfies User,
    ]);

    await expect(result).rejects.toBeInstanceOf(RegistrationConflictError);
    await expect(result).rejects.toMatchObject({ field: 'email' });
    httpTesting.expectNone((request) => request.method === 'POST');
  });

  it('propagates an unavailable-server error for the form to report', async () => {
    const result = firstValueFrom(service.register('NewReader', 'new@example.com', 'not-a-real-password'));
    httpTesting.expectOne('http://localhost:3000/users').error(new ProgressEvent('error'));

    await expect(result).rejects.toMatchObject({ status: 0 });
  });

  it('posts only normalized user fields and a password hash', async () => {
    vi.spyOn(globalThis.crypto, 'randomUUID').mockReturnValue('123e4567-e89b-42d3-a456-426614174000');
    vi.spyOn(
      service as unknown as { hashPassword: (password: string) => Promise<string> },
      'hashPassword',
    ).mockResolvedValue('pbkdf2-sha256$120000$salt$derived');

    const result = firstValueFrom(service.register(' NewReader ', 'Reader@Example.com', 'not-a-real-password'));
    httpTesting.expectOne('http://localhost:3000/users').flush([]);

    const postRequests = await vi.waitFor(() => {
      const requests = httpTesting.match('http://localhost:3000/users');
      expect(requests.length).toBe(1);
      return requests;
    });
    const request = postRequests[0];
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      id: '123e4567-e89b-42d3-a456-426614174000',
      username: 'NewReader',
      email: 'reader@example.com',
      passwordHash: 'pbkdf2-sha256$120000$salt$derived',
    });
    expect(Object.keys(request.request.body as User).sort()).toEqual(
      ['addresses', 'createdAt', 'email', 'id', 'passwordHash', 'profilePhoto', 'username'].sort(),
    );
    expect(request.request.body).toMatchObject({ profilePhoto: null, addresses: [] });

    const createdUser = request.request.body as User;
    request.flush(createdUser, { status: 201, statusText: 'Created' });
    await expect(result).resolves.toEqual({
      id: createdUser.id,
      username: createdUser.username,
      email: createdUser.email,
    });
  });

  it('establishes a safe session after registration and verifies it during login', async () => {
    const registration = firstValueFrom(service.register('RoundTripReader', 'reader@example.com', 'correct-test-password'));
    httpTesting.expectOne('http://localhost:3000/users').flush([]);

    const postRequests = await vi.waitFor(() => {
      const requests = httpTesting.match('http://localhost:3000/users');
      expect(requests.length).toBe(1);
      return requests;
    });
    const createRequest = postRequests[0];
    const createdUser = createRequest.request.body as User;
    createRequest.flush(createdUser, { status: 201, statusText: 'Created' });

    const registeredSession = await registration;
    expect(service.currentUser()).toBeNull();
    expect(Object.keys(registeredSession).sort()).toEqual(['email', 'id', 'username']);

    const storedSession: unknown = JSON.parse(window.localStorage.getItem('nakama-auth-session-v1') ?? 'null');
    expect(storedSession).toEqual(registeredSession);
    expect(storedSession).not.toHaveProperty('passwordHash');

    service.clearSession();
    const login = firstValueFrom(service.login('READER@EXAMPLE.COM', 'correct-test-password'));
    httpTesting.expectOne('http://localhost:3000/users').flush([createdUser]);
    await expect(login).resolves.toEqual(registeredSession satisfies AuthenticatedUser);
    expect(service.currentUser()).toBeNull();

    service.clearSession();
    const rejectedLogin = firstValueFrom(service.login('reader@example.com', 'wrong-test-password'));
    httpTesting.expectOne('http://localhost:3000/users').flush([createdUser]);
    await expect(rejectedLogin).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(service.currentUser()).toBeNull();
    expect(window.localStorage.getItem('nakama-auth-session-v1')).toBeNull();
  });

  it('restores the minimal authenticated user from localStorage', () => {
    const session: AuthenticatedUser = {
      id: 'restored-user-id',
      username: 'RestoredReader',
      email: 'restored@example.com',
    };
    window.localStorage.setItem('nakama-auth-session-v1', JSON.stringify(session));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideStore({ auth: authReducer })],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);

    expect(service.restoreSession()).toEqual(session);
    expect(service.currentUser()).toBeNull();
  });
});
