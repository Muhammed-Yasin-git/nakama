
import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { Address, AddressInput } from '../../../core/interfaces/address.interface';

export const AddressesActions = createActionGroup({
  source: 'Addresses',
  events: {
    'Load Requested': emptyProps(),
    'Load Succeeded': props<{ userId: string; addresses: Address[] }>(),
    'Load Failed': props<{ message: string }>(),

    'Create Requested': props<{ input: AddressInput }>(),
    'Create Succeeded': props<{ address: Address }>(),

    'Update Requested': props<{ addressId: string; input: AddressInput }>(),
    'Update Succeeded': props<{ address: Address }>(),

    'Delete Requested': props<{ addressId: string }>(),
    'Delete Succeeded': props<{ addressId: string; addresses: Address[] }>(),

    'Set Default Requested': props<{ addressId: string }>(),
    'Default Set Succeeded': props<{ addresses: Address[] }>(),

    'Mutation Failed': props<{ message: string }>(),
    'Error Cleared': emptyProps(),
    'State Cleared': emptyProps(),
  },
});
