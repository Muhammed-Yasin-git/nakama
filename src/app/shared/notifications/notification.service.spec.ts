import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  afterEach(() => vi.useRealTimers());

  it('deduplicates identical active notifications', () => {
    const service = new NotificationService();
    const first = service.show('success', 'Saved');
    const second = service.show('success', 'Saved');
    expect(first).toBe(second);
    expect(service.notifications()).toHaveLength(1);
  });

  it('supports manual dismissal and removes a toast after its exit transition', () => {
    vi.useFakeTimers();
    const service = new NotificationService();
    const id = service.show('error', 'Could not save');
    service.dismiss(id);
    expect(service.notifications()[0].leaving).toBe(true);
    vi.advanceTimersByTime(220);
    expect(service.notifications()).toEqual([]);
  });

  it('automatically dismisses a notification after the supplied duration', () => {
    vi.useFakeTimers();
    const service = new NotificationService();
    service.show('information', 'Updated', 1000);
    vi.advanceTimersByTime(1000);
    expect(service.notifications()[0].leaving).toBe(true);
    vi.advanceTimersByTime(220);
    expect(service.notifications()).toEqual([]);
  });
});
