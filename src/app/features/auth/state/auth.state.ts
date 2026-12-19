import type { AuthenticatedUser } from '../../../core/interfaces/user.interface';

export type AuthOperation = 'restore' | 'login' | 'register' | 'logout' | null;
export type AuthStatus = 'restoring' | 'unauthenticated' | 'authenticated' | 'loading' | 'error';

export type AuthError =
  | { code: 'invalid-credentials' }
  | { code: 'registration-conflict'; field: 'username' | 'email' }
  | { code: 'server-unavailable' }
  | { code: 'request-failed' };

export interface AuthState {
  currentUser: AuthenticatedUser | null;
  status: AuthStatus;
  operation: AuthOperation;
  error: AuthError | null;
  sessionRestored: boolean;
}
