import { Injectable } from '@angular/core';
import { delay, Observable, of } from 'rxjs';
import type { SimulatedUpiPaymentStatus } from '../interfaces/order.interface';

export type DemoPaymentOutcome = 'success' | 'failure';
export const DEMO_UPI_ID = 'nakama.demo@upi';
export const DEMO_PAYMENT_DELAY_MS = 850;

/** Deterministic UI-only payment simulator. It never contacts a payment network. */
@Injectable({ providedIn: 'root' })
export class DemoPaymentService {
  simulate(outcome: DemoPaymentOutcome): Observable<SimulatedUpiPaymentStatus> {
    const status: SimulatedUpiPaymentStatus = outcome === 'success' ? 'simulated_success' : 'simulated_failure';
    return of(status).pipe(delay(DEMO_PAYMENT_DELAY_MS));
  }
}
