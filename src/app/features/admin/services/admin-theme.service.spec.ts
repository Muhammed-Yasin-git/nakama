import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminThemeService } from './admin-theme.service';

describe('AdminThemeService', () => {
  const key = 'nakama-admin-theme-v1';

  beforeEach(() => {
    window.localStorage.removeItem(key);
    TestBed.configureTestingModule({ providers: [AdminThemeService] });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    window.localStorage.removeItem(key);
  });

  it('defaults to the system preference and resolves the light system theme', () => {
    const service = TestBed.inject(AdminThemeService);
    expect(service.preference()).toBe('system');
    expect(service.resolvedTheme()).toBe('light');
  });

  it('persists explicit light and dark preferences', () => {
    const service = TestBed.inject(AdminThemeService);
    service.setPreference('dark');
    expect(service.resolvedTheme()).toBe('dark');
    expect(window.localStorage.getItem(key)).toBe('dark');
    service.setPreference('light');
    expect(service.resolvedTheme()).toBe('light');
    expect(window.localStorage.getItem(key)).toBe('light');
  });

  it('restores a valid saved preference', () => {
    window.localStorage.setItem(key, 'dark');
    const service = TestBed.inject(AdminThemeService);
    expect(service.preference()).toBe('dark');
    expect(service.resolvedTheme()).toBe('dark');
  });

  it('ignores an invalid saved preference', () => {
    window.localStorage.setItem(key, 'sepia');
    expect(TestBed.inject(AdminThemeService).preference()).toBe('system');
  });

  it('follows operating-system changes while system mode is selected', () => {
    let listener: ((event: MediaQueryListEvent) => void) | undefined;
    const query = {
      matches: false,
      media: '(prefers-color-scheme: dark)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn((_type: string, callback: EventListenerOrEventListenerObject) => { listener = callback as (event: MediaQueryListEvent) => void; }),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    } as unknown as MediaQueryList;
    vi.spyOn(window, 'matchMedia').mockReturnValue(query);
    const service = TestBed.inject(AdminThemeService);
    listener?.({ matches: true } as MediaQueryListEvent);
    expect(service.resolvedTheme()).toBe('dark');
    service.setPreference('light');
    listener?.({ matches: true } as MediaQueryListEvent);
    expect(service.resolvedTheme()).toBe('light');
    service.setPreference('system');
    expect(service.resolvedTheme()).toBe('dark');
    service.destroy();
    expect(query.removeEventListener).toHaveBeenCalled();
  });

  it('keeps the in-memory theme selection when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('storage unavailable'); });
    const service = TestBed.inject(AdminThemeService);
    expect(() => service.setPreference('dark')).not.toThrow();
    expect(service.resolvedTheme()).toBe('dark');
  });
});
