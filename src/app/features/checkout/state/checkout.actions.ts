
import { createActionGroup, emptyProps, props } from '@ngrx/store';

import type { DemoPaymentOutcome } from '../../../core/services/demo-payment.service';
import type { Order } from '../../../core/interfaces/order.interface';
import type { DirectPurchaseIntent } from '../../../core/interfaces/checkout.interface';

export const CheckoutActions = createActionGroup({
  source: 'Checkout',
  events: {
    // Checkout entry
    'Cart Checkout Started': emptyProps(),
    'Direct Purchase Started': props<DirectPurchaseIntent>(),
    'Checkout Left': emptyProps(),

    // Checkout restoration
    'Checkout Restoration Requested': emptyProps(),
    'Direct Purchase Restored': props<{
      intent: DirectPurchaseIntent | null;
    }>(),

    // Order requests
    'Cod Order Requested': props<{ addressId: string }>(),
    'Upi Simulation Requested': props<{
      addressId: string;
      outcome: DemoPaymentOutcome;
    }>(),

    // Payment and order status
    'Payment Simulation Started': emptyProps(),
    'Order Creation Started': emptyProps(),
    'Payment Simulation Failed': props<{ message: string }>(),
    'Order Created': props<{ order: Order }>(),
    'Order Creation Failed': props<{ message: string }>(),
    'Price Review Required': props<{ message: string }>(),

    // State cleanup
    'State Cleared': emptyProps(),
  },
});
