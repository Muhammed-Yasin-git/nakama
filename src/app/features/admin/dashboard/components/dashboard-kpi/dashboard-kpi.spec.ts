import { TestBed } from '@angular/core/testing';
import { gsap } from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardKpi } from './dashboard-kpi';

describe('DashboardKpi', () => {
  afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

  it('formats a real revenue value using Indian rupees without reduced-motion interpolation', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true, media: '(prefers-reduced-motion: reduce)', onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false) } as unknown as MediaQueryList);
    TestBed.configureTestingModule({ imports: [DashboardKpi] });
    const fixture = TestBed.createComponent(DashboardKpi);
    fixture.componentRef.setInput('title', 'Collected revenue');
    fixture.componentRef.setInput('titleId', 'revenue');
    fixture.componentRef.setInput('icon', 'revenue');
    fixture.componentRef.setInput('value', 1234);
    fixture.componentRef.setInput('currency', true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('₹1,234');
    fixture.destroy();
  });

  it('renders only its title, icon and animated metric while retaining growth input internally', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true, media: '(prefers-reduced-motion: reduce)', onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false) } as unknown as MediaQueryList);
    TestBed.configureTestingModule({ imports: [DashboardKpi] });
    const fixture = TestBed.createComponent(DashboardKpi);
    fixture.componentRef.setInput('title', 'Total orders');
    fixture.componentRef.setInput('titleId', 'orders');
    fixture.componentRef.setInput('icon', 'orders');
    fixture.componentRef.setInput('value', 12);
    fixture.componentRef.setInput('growth', { label: '0% vs prior period', direction: 'neutral' });
    fixture.detectChanges();

    const card = fixture.nativeElement as HTMLElement;
    expect(card.querySelector('h2')?.textContent?.trim()).toBe('Total orders');
    expect(card.querySelector('.kpi-icon-shell svg')).not.toBeNull();
    expect(card.querySelector('.kpi-value')?.textContent?.trim()).toBe('12');
    expect(card.querySelector('.kpi-supporting')).toBeNull();
    expect(card.textContent).not.toContain('0% vs prior period');
    expect(getComputedStyle(card.querySelector('.dashboard-kpi-card')!).minHeight).toBe('106px');
    fixture.destroy();
  });

  it('reverts its scoped counter tween when destroyed', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false, media: '(prefers-reduced-motion: reduce)', onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false) } as unknown as MediaQueryList);
    const tweenFactory = vi.spyOn(gsap, 'to');
    TestBed.configureTestingModule({ imports: [DashboardKpi] });
    const fixture = TestBed.createComponent(DashboardKpi);
    fixture.componentRef.setInput('title', 'Total orders');
    fixture.componentRef.setInput('titleId', 'orders');
    fixture.componentRef.setInput('icon', 'orders');
    fixture.componentRef.setInput('value', 12);
    fixture.detectChanges();
    const tween = tweenFactory.mock.results[0]?.value;
    expect(tween?.parent).toBeTruthy();
    fixture.destroy();
    expect(tween?.parent).toBeNull();
  });
});

