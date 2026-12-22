import type { Address } from './address.interface';

export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  mobileNumber?: string;
  profilePhoto?: string | null;
  addresses?: Address[];
  /** Demo-only access role. Missing, null, or unknown API values normalize to customer. */
  role?: UserRole | null;
}

export type UserRole = 'customer' | 'admin';

/** Safe client-side session shape; credential material is intentionally excluded. */
export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
}

/** Safe profile shape returned to the client; it never includes password material. */
export interface CustomerProfile {
  id: string;
  username: string;
  email: string;
  mobileNumber: string;
  createdAt: string;
  profilePhoto: string | null;
}

/** Editable profile fields only. ID and email are deliberately excluded. */
export interface ProfileUpdate {
  username: string;
  mobileNumber: string;
}

