import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { AuthenticatedUser } from '../../../core/interfaces/user.interface';
import type { AuthError } from './auth.state';

export const AuthActions = createActionGroup({
  source: 'Authentication',
  events: {
    'Restore Session Requested': emptyProps(),
    'Session Restored': props<{ user: AuthenticatedUser | null }>(),
    'Login Requested': props<{ email: string; password: string }>(),
    'Login Succeeded': props<{ user: AuthenticatedUser }>(),
    'Login Failed': props<{ error: AuthError }>(),
    'Registration Requested': props<{ username: string; email: string; password: string }>(),
    'Registration Succeeded': props<{ user: AuthenticatedUser }>(),
    'Registration Failed': props<{ error: AuthError }>(),
    'Auth Feedback Cleared': emptyProps(),
    'Profile Identity Updated': props<{ username: string }>(),
    'Logout Requested': emptyProps(),
    'Logout Succeeded': emptyProps(),
  },
});
