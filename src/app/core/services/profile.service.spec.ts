import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { User } from '../interfaces/user.interface';
import { ProfileService } from './profile.service';

describe('ProfileService', () => {
  let service: ProfileService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProfileService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('returns a safe profile without password hash material', () => {
    let profile: unknown;
    service.getProfile('reader-a').subscribe((value) => profile = value);
    http.expectOne('http://localhost:3000/users/reader-a').flush({ ...user(), profilePhoto: 'data:image/jpeg;base64,account-photo' });
    expect(profile).toEqual({ id: 'reader-a', username: 'Reader', email: 'reader@example.com', mobileNumber: '', createdAt: '2026-01-01T00:00:00.000Z', profilePhoto: 'data:image/jpeg;base64,account-photo' });
    expect(profile).not.toHaveProperty('passwordHash');
  });

  it('patches only editable profile fields, never ID or email', () => {
    let username = '';
    service.updateProfile('reader-a', { username: 'NewReader', mobileNumber: '9000000000' }).subscribe((value) => username = value.username);
    const request = http.expectOne('http://localhost:3000/users/reader-a');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ username: 'NewReader', mobileNumber: '9000000000' });
    request.flush({ ...user(), username: 'NewReader', mobileNumber: '9000000000' });
    expect(username).toBe('NewReader');
  });

  it('persists the resized photo only on the authenticated user record', () => {
    let photo: string | null | undefined;
    service.updateProfilePhoto('reader-a', 'data:image/jpeg;base64,compressed').subscribe((value) => photo = value.profilePhoto);
    const request = http.expectOne('http://localhost:3000/users/reader-a');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ profilePhoto: 'data:image/jpeg;base64,compressed' });
    request.flush({ ...user(), profilePhoto: 'data:image/jpeg;base64,compressed' });
    expect(photo).toBe('data:image/jpeg;base64,compressed');
  });
});

function user(): User {
  return { id: 'reader-a', username: 'Reader', email: 'reader@example.com', passwordHash: 'secret-hash', createdAt: '2026-01-01T00:00:00.000Z' };
}
