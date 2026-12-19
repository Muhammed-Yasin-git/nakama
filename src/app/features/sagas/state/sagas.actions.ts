import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { Saga } from '../../../core/interfaces/saga.interface';

export const SagasActions = createActionGroup({
  source: 'Sagas',
  events: {
    'Load Sagas': emptyProps(),
    'Sagas Load Started': emptyProps(),
    'Sagas Load Succeeded': props<{ sagas: Saga[] }>(),
    'Sagas Load Failed': props<{ message: string }>(),
  },
});
