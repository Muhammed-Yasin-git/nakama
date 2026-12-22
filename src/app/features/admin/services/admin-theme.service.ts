import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, OnDestroy, PLATFORM_ID, signal } from '@angular/core';

export type AdminThemePreference = 'light' | 'dark' | 'system';
export type ResolvedAdminTheme = Exclude<AdminThemePreference, 'system'>;

const STORAGE_KEY = 'nakama-admin-theme-v1';

/** Owns admin-only theme preference and OS theme synchronization. */
@Injectable({ providedIn: 'root' })
export class AdminThemeService implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly systemIsDark = signal(false);
  private mediaQuery: MediaQueryList | null = null;
  private readonly onSystemThemeChange = (event: MediaQueryListEvent): void => {
    this.systemIsDark.set(event.matches);
  };

  readonly preference = signal<AdminThemePreference>('system');
  readonly resolvedTheme = computed<ResolvedAdminTheme>(() => {
    const preference = this.preference();
    return preference === 'system' ? (this.systemIsDark() ? 'dark' : 'light') : preference;
  });

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    this.systemIsDark.set(this.mediaQuery.matches);
    this.mediaQuery.addEventListener('change', this.onSystemThemeChange);
    this.preference.set(this.readPreference());
  }

  /** Persist a supported preference; resolved mode remains reactive to system changes. */
  setPreference(preference: AdminThemePreference): void {
    this.preference.set(preference);
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Theme selection still works for the current view if storage is unavailable.
    }
  }

  /** Release the media-query listener when the application service is destroyed. */
  destroy(): void {
    this.mediaQuery?.removeEventListener('change', this.onSystemThemeChange);
    this.mediaQuery = null;
  }

  ngOnDestroy(): void { this.destroy(); }

  private readPreference(): AdminThemePreference {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
    } catch {
      return 'system';
    }
  }
}
