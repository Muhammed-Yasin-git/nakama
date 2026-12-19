import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { CustomerProfile, ProfileUpdate } from '../../../core/interfaces/user.interface';

export const ProfileActions = createActionGroup({
  source: 'Profile',
  events: {
    'Load Requested': emptyProps(),
    'Load Succeeded': props<{ profile: CustomerProfile }>(),
    'Load Failed': props<{ message: string }>(),
    'Update Requested': props<{ update: ProfileUpdate }>(),
    'Update Succeeded': props<{ profile: CustomerProfile }>(),
    'Update Failed': props<{ message: string }>(),
    'Photo Update Requested': props<{ profilePhoto: string }>(),
    'Photo Update Succeeded': props<{ profile: CustomerProfile }>(),
    'Photo Update Failed': props<{ message: string }>(),
    'State Cleared': emptyProps(),
  },
});
