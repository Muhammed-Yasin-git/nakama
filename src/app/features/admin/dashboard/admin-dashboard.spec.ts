import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideEffects } from '@ngrx/effects';
import { provideState, provideStore, Store } from '@ngrx/store';
import { NEVER } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminDashboardDataService } from './services/admin-dashboard-data.service';
import { adminDashboardFeature } from './state/dashboard.reducer';
import { DashboardActions } from './state/dashboard.actions';
import { AdminDashboardEffects } from './state/dashboard.effects';
import { AdminDashboard } from './admin-dashboard';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';
import type { Order } from '../../../core/interfaces/order.interface';

describe('AdminDashboard', () => {
  afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

  function createFixture(): ComponentFixture<AdminDashboard> {
    TestBed.configureTestingModule({
      imports: [AdminDashboard],
      providers: [provideStore(), provideState(adminDashboardFeature), provideEffects(AdminDashboardEffects), { provide: AdminDashboardDataService, useValue: { load: () => NEVER } }],
    });
    return TestBed.createComponent(AdminDashboard);
  }

  it('renders exactly eight Bento sections, a functional date selector and loading skeletons without confirmed zeroes', () => {
    const fixture = createFixture();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Dashboard');
    expect(root.textContent).not.toContain('Your store at a glance.');
    expect(root.querySelector('header')?.classList.contains('items-center')).toBe(true);
    expect(root.querySelector('[data-dashboard-title]')).not.toBeNull();
    expect(root.querySelectorAll('app-admin-card')).toHaveLength(8);
    expect(root.querySelectorAll('.admin-kpi-card')).toHaveLength(0);
    expect(root.querySelector('.date-range-trigger')?.getAttribute('aria-haspopup')).toBe('listbox');
    expect(root.querySelector('button[disabled]')?.getAttribute('aria-label')).toBe('Refresh dashboard data');
    expect(root.textContent).not.toContain('future phase');
    expect(root.textContent).not.toContain('will connect to live');
    fixture.destroy();
  });

  it('shows a retry state after the initial request fails', () => {
    const fixture = createFixture();
    fixture.detectChanges();
    TestBed.inject(Store).dispatch(DashboardActions.loadFailed({ message: 'Offline' }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Offline');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Retry');
    fixture.destroy();
  });

  it('validates custom dates and applies a valid range without refetching', () => {
    const fixture = createFixture();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.onPresetSelected('custom');
    component.customStart.set('2026-12-20');
    component.customEnd.set('2026-12-19');
    component.applyCustomRange();
    expect(component.customRangeError()).toContain('start on or before');
    component.customEnd.set('2026-12-21');
    component.applyCustomRange();
    expect(component.customRangeError()).toBe('');
    expect(component.range().startDate).toBe('2026-12-20');
    expect(component.rangeSummary()).toBe('20–21 Dec 2026');
    expect(component.selectedPreset()).toBe('custom');
    fixture.destroy();
  });

  it('shows one inventory quantity indicator and falls back for a missing cover image', () => {
    const fixture = createFixture();
    fixture.detectChanges();
    const product: MangaProduct = { id: 'p-low', title: 'One Piece, Vol. 47', series: 'One Piece', volume: 47, edition: 'English', price: 499, originalPrice: 625, discountPercent: 20, coverImage: null, description: '', stock: 3, rating: 4.5, addedAt: '2026-12-19', sagaId: 'east-blue', sagaSlug: 'east-blue' };
    TestBed.inject(Store).dispatch(DashboardActions.loadSucceeded({ data: { products: [product], orders: [] as Order[], customers: [] }, refreshedAt: '2026-12-21T12:00:00Z' }));
    fixture.detectChanges();
    const item = (fixture.nativeElement as HTMLElement).querySelector('.inventory-alert-item');
    expect(item?.textContent).toContain('3 units remaining');
    expect(item?.textContent).not.toContain('3 available');
    expect(item?.querySelector('.inventory-cover-empty')).toBeTruthy();
    fixture.destroy();
  });

  it('skips dashboard entrance motion when reduced motion is requested', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)', media: query, onchange: null,
      addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false),
    }) as unknown as MediaQueryList);
    const fixture = createFixture();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-dashboard-title]')?.getAttribute('style')).toBeNull();
    fixture.destroy();
  });
});

