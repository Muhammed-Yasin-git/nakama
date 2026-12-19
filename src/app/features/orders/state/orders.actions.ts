import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { CancelOrderRequest, Order } from '../../../core/interfaces/order.interface';

export const OrdersActions = createActionGroup({
  source: 'Orders',
  events: {
    'Load Requested': emptyProps(),
    'Load Started': props<{ userId: string }>(),
    'Load Succeeded': props<{ userId: string; orders: Order[] }>(),
    'Load Failed': props<{ userId: string | null; message: string }>(),
    'Detail Requested': props<{ orderId: string }>(),
    'Detail Started': props<{ userId: string; orderId: string }>(),
    'Detail Succeeded': props<{ userId: string; orderId: string; order: Order | null }>(),
    'Detail Failed': props<{ userId: string | null; orderId: string; message: string }>(),
    'Cancellation Requested': props<{ orderId: string; request: CancelOrderRequest }>(),
    'Cancellation Succeeded': props<{ userId: string; order: Order }>(),
    'Cancellation Failed': props<{ orderId: string; message: string }>(),
    'Feedback Cleared': emptyProps(),
    'State Cleared': emptyProps(),
  },
});
