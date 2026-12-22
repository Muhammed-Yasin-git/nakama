import { TestBed } from '@angular/core/testing';
import { gsap } from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrderStatusChart } from './order-status-chart';

describe('OrderStatusChart', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('shows an empty state for zero orders', () => {
    TestBed.configureTestingModule({ imports: [OrderStatusChart] });
    const fixture = TestBed.createComponent(OrderStatusChart);
    fixture.componentRef.setInput('counts', []);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No orders in this period.');
    fixture.destroy();
  });

  it('shows the total, supported statuses and accessible chart segments', () => {
    TestBed.configureTestingModule({ imports: [OrderStatusChart] });
    const fixture = TestBed.createComponent(OrderStatusChart);
    fixture.componentRef.setInput('counts', [{ status: 'placed', count: 2, percentage: 66.666 }, { status: 'cancelled', count: 1, percentage: 33.333 }]);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('3');
    expect(host.textContent).toContain('Placed');
    expect(host.textContent).toContain('Cancelled');
    expect(host.querySelectorAll('circle[stroke-dasharray]')).toHaveLength(2);
    expect(host.querySelectorAll('title')).toHaveLength(0);
    expect(host.querySelector('.status-chart-region')?.getAttribute('title')).toBe('');
    expect([...host.querySelectorAll<HTMLElement>('[title]')].every((element) => element.getAttribute('title') === '')).toBe(true);
    const chartSvg = host.querySelector<SVGSVGElement>('svg');
    expect(chartSvg?.getAttribute('role')).toBe('group');
    expect(chartSvg?.getAttribute('aria-labelledby')).toBe('order-status-chart-label');
    expect(host.querySelector('#order-status-chart-label')?.textContent).toContain('Chart showing each order status');
    const placed = host.querySelector<SVGCircleElement>('.status-segment');
    expect(placed?.getAttribute('tabindex')).toBe('0');
    expect(placed?.querySelector('title')).toBeNull();
    expect(placed?.getAttribute('aria-label')).toContain('Placed: 2, 67 percent');
    placed?.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    const tooltip = document.body.querySelector<HTMLElement>('.status-floating-tooltip');
    expect(tooltip?.getAttribute('aria-hidden')).toBe('false');
    expect(tooltip?.textContent).toContain('Placed');
    expect(tooltip?.textContent).toContain('Total orders');
    fixture.destroy();
  });

  it('keeps count and percentage in separate tabular legend columns', () => {
    TestBed.configureTestingModule({ imports: [OrderStatusChart] });
    const fixture = TestBed.createComponent(OrderStatusChart);
    fixture.componentRef.setInput('counts', [{ status: 'processing', count: 12, percentage: 100 }]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.status-chart-layout')).not.toBeNull();
    expect(host.querySelector('.status-ring-wrap')).not.toBeNull();
    expect(host.querySelector('.status-legend-row')).not.toBeNull();
    expect(host.querySelector('.status-legend-count')?.textContent?.trim()).toBe('12');
    expect(host.querySelector('.status-legend-percentage')?.textContent?.trim()).toBe('100%');
    expect(host.querySelector('.status-legend-count')?.classList.contains('tabular-nums')).toBe(true);
    expect(host.querySelector('.status-legend-percentage')?.classList.contains('tabular-nums')).toBe(true);
    fixture.destroy();
  });

  it('uses two reusable quickTo tweens, handles rapid re-entry and cleans up', async () => {
    const quickTo = vi.spyOn(gsap, 'quickTo');
    TestBed.configureTestingModule({ imports: [OrderStatusChart] });
    const fixture = TestBed.createComponent(OrderStatusChart);
    fixture.componentRef.setInput('counts', [{ status: 'placed', count: 10, percentage: 91 }, { status: 'cancelled', count: 1, percentage: 9 }]);
    fixture.detectChanges();

    const segment = (fixture.nativeElement as HTMLElement).querySelector<SVGCircleElement>('.status-segment');
    const tooltip = document.body.querySelector<HTMLElement>('.status-floating-tooltip');
    expect(segment?.getAttribute('pointer-events')).toBe('visibleStroke');
    expect(tooltip?.parentElement).toBe(document.body);
    segment?.dispatchEvent(new PointerEvent('pointerenter', { clientX: window.innerWidth - 2, clientY: window.innerHeight - 2 }));
    fixture.detectChanges();
    expect(tooltip?.getAttribute('aria-hidden')).toBe('false');
    expect(tooltip?.textContent).toContain('91%');
    expect(Number(gsap.getProperty(tooltip, 'x'))).toBeLessThanOrEqual(window.innerWidth - 176 - 8);
    expect(Number(gsap.getProperty(tooltip, 'y'))).toBeLessThanOrEqual(window.innerHeight - 112 - 8);

    segment?.dispatchEvent(new PointerEvent('pointermove', { clientX: 120, clientY: 150 }));
    segment?.dispatchEvent(new PointerEvent('pointermove', { clientX: 130, clientY: 160 }));
    expect(quickTo).toHaveBeenCalledTimes(2);

    segment?.dispatchEvent(new PointerEvent('pointerleave'));
    const secondSegment = (fixture.nativeElement as HTMLElement).querySelectorAll<SVGCircleElement>('.status-segment')[1];
    secondSegment?.dispatchEvent(new PointerEvent('pointerenter', { clientX: 240, clientY: 260 }));
    await new Promise<void>((resolve) => setTimeout(resolve, 190));
    fixture.detectChanges();
    expect(tooltip?.getAttribute('aria-hidden')).toBe('false');
    expect(tooltip?.textContent).toContain('Cancelled');

    fixture.destroy();
    expect(document.body.querySelector('.status-floating-tooltip')).toBeNull();
    expect(gsap.getTweensOf(tooltip).length).toBe(0);
  });

  it('copies admin theme tokens to the body tooltip and updates them when resolved theme changes', async () => {
    const shell = document.createElement('div');
    shell.className = 'admin-shell';
    shell.dataset['theme'] = 'light';
    shell.style.setProperty('--admin-elevated', '#ffffff');
    shell.style.setProperty('--admin-border', '#e0ded8');
    shell.style.setProperty('--admin-text', '#18181b');
    shell.style.setProperty('--admin-muted', '#52525b');
    shell.style.setProperty('--admin-accent', '#80663e');
    shell.style.setProperty('--admin-shadow', '0 10px 24px rgb(0 0 0 / 12%)');
    document.body.appendChild(shell);

    TestBed.configureTestingModule({ imports: [OrderStatusChart] });
    const fixture = TestBed.createComponent(OrderStatusChart);
    fixture.componentRef.setInput('counts', [{ status: 'placed', count: 1, percentage: 100 }]);
    fixture.detectChanges();
    const tooltip = document.body.querySelector<HTMLElement>('.status-floating-tooltip');
    expect(tooltip?.style.getPropertyValue('--admin-elevated')).toBe('#ffffff');

    shell.style.setProperty('--admin-elevated', '#222225');
    shell.style.setProperty('--admin-border', '#3a3834');
    shell.style.setProperty('--admin-text', '#f5f0e8');
    shell.style.setProperty('--admin-muted', '#a6a19a');
    shell.style.setProperty('--admin-accent', '#c6a66b');
    shell.dataset['theme'] = 'dark';
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    expect(tooltip?.style.getPropertyValue('--admin-elevated')).toBe('#222225');
    expect(tooltip?.style.getPropertyValue('--admin-accent')).toBe('#c6a66b');

    fixture.destroy();
    shell.remove();
  });

  it('uses immediate tooltip positioning when reduced motion is requested', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList);
    const quickTo = vi.spyOn(gsap, 'quickTo');
    TestBed.configureTestingModule({ imports: [OrderStatusChart] });
    const fixture = TestBed.createComponent(OrderStatusChart);
    fixture.componentRef.setInput('counts', [{ status: 'placed', count: 1, percentage: 100 }]);
    fixture.detectChanges();

    const segment = (fixture.nativeElement as HTMLElement).querySelector<SVGCircleElement>('.status-segment');
    segment?.dispatchEvent(new PointerEvent('pointerenter', { clientX: 100, clientY: 120 }));
    fixture.detectChanges();
    const tooltip = document.body.querySelector<HTMLElement>('.status-floating-tooltip');
    expect(tooltip?.getAttribute('aria-hidden')).toBe('false');
    expect(quickTo).not.toHaveBeenCalled();
    expect(Number(gsap.getProperty(tooltip, 'x'))).toBe(114);
    expect(Number(gsap.getProperty(tooltip, 'y'))).toBe(134);
    fixture.destroy();
  });
});
