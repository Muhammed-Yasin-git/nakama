import { provideEffects } from '@ngrx/effects';
import { CheckoutEffects } from './checkout.effects';

/** The state is root-registered so Buy Now can set its transient intent before route navigation. */
export const checkoutStateProviders = [provideEffects(CheckoutEffects)];
