import { afterEach, describe, expect, it, vi } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { DemoPaymentService } from './demo-payment.service';

describe('DemoPaymentService', () => {
  afterEach(() => vi.useRealTimers());

  it('returns deterministic success or failure only after the demo loading interval', async () => {
    const service = new DemoPaymentService();
    vi.useFakeTimers();
    const success = firstValueFrom(service.simulate('success'));
    const failure = firstValueFrom(service.simulate('failure'));
    await vi.advanceTimersByTimeAsync(850);
    await expect(success).resolves.toBe('simulated_success');
    await expect(failure).resolves.toBe('simulated_failure');
  });
});
