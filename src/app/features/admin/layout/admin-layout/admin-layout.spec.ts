import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideState, provideStore } from '@ngrx/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authFeature } from '../../../auth/state/auth.reducer';
import type Lenis from 'lenis';
import { ADMIN_LENIS_FACTORY } from '../../services/admin-lenis.service';
import { LenisControllerService } from '../../../../core/services/lenis-controller.service';
import { AdminLayout } from './admin-layout';

describe('AdminLayout', () => {
  const key = 'nakama-admin-sidebar-collapsed-v1';
  let lenisInstance: { raf: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> };
  let lenisFactory: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    window.localStorage.removeItem(key);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: false, media: query, onchange: null,
      addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false),
    }) as unknown as MediaQueryList);
    lenisInstance = { raf: vi.fn(), start: vi.fn(), stop: vi.fn(), destroy: vi.fn() };
    lenisFactory = vi.fn(() => lenisInstance as unknown as Lenis);
    TestBed.configureTestingModule({
      imports: [AdminLayout],
      providers: [provideRouter([]), provideStore(), provideState(authFeature), { provide: ADMIN_LENIS_FACTORY, useValue: lenisFactory }],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.style.overflow = '';
    window.localStorage.removeItem(key);
    TestBed.resetTestingModule();
  });

  it('skips the workspace entrance animation when reduced motion is requested', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }) as unknown as MediaQueryList);
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[data-admin-shell-sidebar]')?.getAttribute('style')).toBeNull();
    expect(root.querySelector('[data-admin-shell-header]')?.getAttribute('style')).toBeNull();
    fixture.destroy();
  });

  it('renders the persistent workspace rail, header and nested outlet', () => {
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#admin-sidebar')).toBeTruthy();
    expect(root.querySelector('app-admin-header')).toBeTruthy();
    expect(root.querySelector('router-outlet')).toBeTruthy();
    expect(root.querySelector('main.admin-main')?.hasAttribute('data-lenis-prevent')).toBe(false);
    expect(root.querySelector('main.admin-main')?.getAttribute('tabindex')).toBe('0');
    expect(root.querySelector('#admin-sidebar')?.hasAttribute('data-lenis-prevent')).toBe(true);
    expect(root.querySelector('.admin-nav')?.hasAttribute('data-lenis-prevent')).toBe(true);
    expect(lenisFactory).toHaveBeenCalledWith(expect.objectContaining({
      wrapper: root.querySelector('main.admin-main'),
      content: root.querySelector('.admin-scroll-content'),
      smoothWheel: true, lerp: 0.1, autoRaf: false, syncTouch: false,
    }));
  });

  it('collapses the desktop rail and persists that preference', () => {
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    fixture.componentInstance.isMobileViewport.set(false);
    fixture.componentInstance.toggleSidebar();
    fixture.detectChanges();
    expect(fixture.componentInstance.sidebarCollapsed()).toBe(true);
    expect(window.localStorage.getItem(key)).toBe('collapsed');
    expect((fixture.nativeElement as HTMLElement).querySelector('.admin-workspace')?.classList.contains('is-collapsed')).toBe(true);
  });

  it('restores the desktop sidebar preference on construction', () => {
    window.localStorage.setItem(key, 'collapsed');
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    expect(fixture.componentInstance.sidebarCollapsed()).toBe(true);
  });

  it('opens the mobile drawer, locks page scroll and closes on Escape', () => {
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    fixture.componentInstance.isMobileViewport.set(true);
    fixture.componentInstance.toggleSidebar();
    fixture.detectChanges();
    expect(fixture.componentInstance.mobileDrawerOpen()).toBe(true);
    expect(lenisInstance.stop).toHaveBeenCalledOnce();
    expect(document.body.style.overflow).toBe('hidden');
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    fixture.componentInstance.onDrawerKeydown(event);
    fixture.detectChanges();
    expect(fixture.componentInstance.mobileDrawerOpen()).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(lenisInstance.start).toHaveBeenCalledOnce();
  });

  it('closes the mobile drawer from the backdrop action', () => {
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    fixture.componentInstance.openMobileDrawer();
    fixture.detectChanges();
    fixture.componentInstance.closeMobileDrawer(false);
    expect(fixture.componentInstance.mobileDrawerOpen()).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(lenisInstance.start).toHaveBeenCalledOnce();
  });

  it('leaves admin scrolling native when reduced motion is requested and restores the customer Lenis on destroy', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)', media: query, onchange: null,
      addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false),
    }) as unknown as MediaQueryList);
    const customerLenis = { start: vi.fn(), stop: vi.fn(), raf: vi.fn(), destroy: vi.fn() } as unknown as Lenis;
    TestBed.inject(LenisControllerService).setInstance(customerLenis);
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    expect(customerLenis.stop).toHaveBeenCalledOnce();
    expect(lenisFactory).not.toHaveBeenCalled();
    fixture.destroy();
    expect(customerLenis.start).toHaveBeenCalledOnce();
  });
});
