import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gsap } from 'gsap';
import { RevenueChart } from './revenue-chart';

describe('RevenueChart', () => {
  afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

  it('shows keyboard-accessible revenue points and a tooltip value', () => {
    TestBed.configureTestingModule({ imports: [RevenueChart] });
    const fixture = TestBed.createComponent(RevenueChart);
    fixture.componentRef.setInput('points', [{ key: '2026-12-20', label: '20 Dec', amount: 1000 }, { key: '2026-12-21', label: '21 Dec', amount: 500 }]);
    fixture.detectChanges();
    const point = (fixture.nativeElement as HTMLElement).querySelector<SVGGElement>('.chart-point');
    expect(point?.getAttribute('tabindex')).toBe('0');
    expect(point?.getAttribute('aria-label')).toContain('₹1,000');
    point?.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('₹1,000');
    fixture.destroy();
  });

  it('renders a zero baseline, zero axis label and selected-period dates after a confirmed empty revenue result', () => {
    TestBed.configureTestingModule({ imports: [RevenueChart] });
    const fixture = TestBed.createComponent(RevenueChart);
    fixture.componentRef.setInput('points', []);
    fixture.componentRef.setInput('timelineStart', '2026-12-19');
    fixture.componentRef.setInput('timelineEnd', '2026-12-21');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('No collected revenue in this period.');
    expect(root.querySelectorAll('.chart-point')).toHaveLength(3);
    expect(root.textContent).toContain('₹0');
    expect(root.querySelector('.revenue-line')?.getAttribute('d')).toContain('198');
    expect(root.textContent).toContain('19 Dec');
    expect(root.textContent).toContain('21 Dec');
    fixture.destroy();
  });

  it('bounds zero-baseline points for long All time ranges', () => {
    TestBed.configureTestingModule({ imports: [RevenueChart] });
    const fixture = TestBed.createComponent(RevenueChart);
    fixture.componentRef.setInput('points', []);
    fixture.componentRef.setInput('timelineStart', '2000-01-01');
    fixture.componentRef.setInput('timelineEnd', '2026-12-21');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.chart-point').length).toBeLessThanOrEqual(60);
    fixture.destroy();
  });

  it('uses native static rendering when reduced motion is requested and cleans up scoped tweens', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)', media: query, onchange: null,
      addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false),
    }) as unknown as MediaQueryList);
    TestBed.configureTestingModule({ imports: [RevenueChart] });
    const fixture = TestBed.createComponent(RevenueChart);
    fixture.componentRef.setInput('points', [{ key: 'today', label: 'Today', amount: 100 }]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('svg')?.getAttribute('style')).toBeNull();
    fixture.destroy();
  });

  it('reverts chart entrance and update tweens when the chart is destroyed', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false, media: '(prefers-reduced-motion: reduce)', onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false) } as unknown as MediaQueryList);
    const tweenFactory = vi.spyOn(gsap, 'fromTo');
    TestBed.configureTestingModule({ imports: [RevenueChart] });
    const fixture = TestBed.createComponent(RevenueChart);
    fixture.componentRef.setInput('points', [{ key: 'today', label: 'Today', amount: 100 }]);
    fixture.detectChanges();
    const tween = tweenFactory.mock.results[0]?.value;
    expect(tween?.parent).toBeTruthy();
    fixture.destroy();
    expect(tween?.parent).toBeNull();
  });
});

