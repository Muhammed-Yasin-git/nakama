import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import type { CustomerProfile, ProfileUpdate, User } from '../interfaces/user.interface';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);

  getProfile(userId: string): Observable<CustomerProfile> {
    return this.http.get<User>(`${API_BASE_URL}/users/${encodeURIComponent(userId)}`).pipe(map(toProfile));
  }

  updateProfile(userId: string, update: ProfileUpdate): Observable<CustomerProfile> {
    const payload: Pick<User, 'username' | 'mobileNumber'> = {
      username: update.username.trim(),
      mobileNumber: update.mobileNumber.trim(),
    };
    return this.http.patch<User>(`${API_BASE_URL}/users/${encodeURIComponent(userId)}`, payload).pipe(map(toProfile));
  }

  updateProfilePhoto(userId: string, profilePhoto: string): Observable<CustomerProfile> {
    return this.http.patch<User>(`${API_BASE_URL}/users/${encodeURIComponent(userId)}`, { profilePhoto }).pipe(map(toProfile));
  }
}

function toProfile(user: User): CustomerProfile {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    mobileNumber: user.mobileNumber ?? '',
    createdAt: user.createdAt,
    profilePhoto: user.profilePhoto ?? null,
  };
}
