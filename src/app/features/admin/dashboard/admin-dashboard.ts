import { DOCUMENT } from '@angular/common';
import { AfterViewInit, Component, ElementRef, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { Store } from '@ngrx/store';
import { gsap } from 'gsap';
import type { DashboardDateRange, DashboardRangePreset } from './models/admin-dashboard.models';
import { resolveDashboardDateRange } from './utils/admin-dashboard.utils';
import { DashboardActions } from './state/dashboard.actions';
import { selectDashboardError, selectDashboardHasData, selectDashboardIsLoading, selectDashboardIsRefreshing, selectDashboardLastUpdatedAt, selectDashboardRange, selectDashboardStatus, selectDashboardViewModel } from './state/dashboard.selectors';
import { AdminCard } from '../shared/components/admin-card/admin-card';
import { DashboardKpi } from './components/dashboard-kpi/dashboard-kpi';
import { RevenueChart } from './components/revenue-chart/revenue-chart';
import { OrderStatusChart } from './components/order-status-chart/order-status-chart';
import { DateRangeDropdown } from './components/date-range-dropdown/date-range-dropdown';

/** Dashboard entrance remains scoped to the routed page; data changes never replay this timeline. */
@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [AdminCard, DashboardKpi, RevenueChart, OrderStatusChart, DateRangeDropdown],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.css',
})
export class AdminDashboard implements OnInit, AfterViewInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly store = inject(Store);
  @ViewChild('dashboardRoot', { static: true }) private dashboardRoot!: ElementRef<HTMLElement>;
  readonly viewModel = this.store.selectSignal(selectDashboardViewModel);
  readonly hasData = this.store.selectSignal(selectDashboardHasData);
  readonly loading = this.store.selectSignal(selectDashboardIsLoading);
  readonly refreshing = this.store.selectSignal(selectDashboardIsRefreshing);
  readonly status = this.store.selectSignal(selectDashboardStatus);
  readonly error = this.store.selectSignal(selectDashboardError);
  readonly range = this.store.selectSignal(selectDashboardRange);
  readonly lastUpdatedAt = this.store.selectSignal(selectDashboardLastUpdatedAt);
  readonly customStart = signal('');
  readonly customEnd = signal('');
  readonly customRangeError = signal('');
  readonly datePickerPreset = signal<DashboardRangePreset>('last7Days');
  readonly skeletons = ['Revenue loading', 'Orders loading', 'Customers loading', 'Products loading'];
  readonly failedCoverIds = signal<ReadonlySet<string>>(new Set());
  private animationContext?: gsap.Context;

  ngOnInit(): void { this.store.dispatch(DashboardActions.loadRequested()); }

  ngAfterViewInit(): void {
    const root = this.dashboardRoot.nativeElement;
    if (this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const heading = Array.from(root.querySelectorAll<HTMLElement>('[data-dashboard-title]'));
    const kpis = Array.from(root.querySelectorAll<HTMLElement>('[data-dashboard-kpi]'));
    const analytics = Array.from(root.querySelectorAll<HTMLElement>('[data-dashboard-analytics]'));
    const activity = Array.from(root.querySelectorAll<HTMLElement>('[data-dashboard-activity]'));
    // The single original workspace timeline is preserved; later data refreshes only update scoped child visuals.
    try {
      this.animationContext = gsap.context(() => {
        const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
        timeline.fromTo(heading, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.05 }, 0.2);
        timeline.fromTo(kpis, { autoAlpha: 0, y: 18, scale: 0.985 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.32, stagger: 0.055 }, '-=0.2');
        timeline.fromTo(analytics, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.32, stagger: 0.06 }, '-=0.22');
        timeline.fromTo(activity, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.32, stagger: 0.06 }, '-=0.22');
      }, root);
    } catch {
      [...heading, ...kpis, ...analytics, ...activity].forEach((element) => gsap.set(element, { clearProps: 'all' }));
    }
  }

  ngOnDestroy(): void { this.animationContext?.revert(); this.animationContext = undefined; }

  onPresetSelected(value: DashboardRangePreset): void {
    this.datePickerPreset.set(value);
    if (value === 'custom') return;
    const next = resolveDashboardDateRange(value);
    if (next) this.store.dispatch(DashboardActions.dateRangeChanged({ range: next }));
    this.customRangeError.set('');
  }

  applyCustomRange(): void {
    const next = resolveDashboardDateRange('custom', new Date(), this.customStart(), this.customEnd());
    if (!next) { this.customRangeError.set('Choose valid dates with the start on or before the end.'); return; }
    this.customRangeError.set('');
    this.store.dispatch(DashboardActions.dateRangeChanged({ range: next }));
  }

  setCustomStart(event: Event): void { this.customStart.set((event.target as HTMLInputElement).value); }
  setCustomEnd(event: Event): void { this.customEnd.set((event.target as HTMLInputElement).value); }

  refresh(): void { this.store.dispatch(DashboardActions.refreshRequested()); }
  retry(): void { this.store.dispatch(DashboardActions.loadRequested()); }
  onInventoryImageError(productId: string): void { this.failedCoverIds.update((ids) => new Set(ids).add(productId)); }

  statusLabel(value: string): string { return value[0].toUpperCase() + value.slice(1); }
  orderStatusClass(value: string): string {
    if (value === 'cancelled') return 'status-cancelled';
    if (value === 'delivered') return 'status-delivered';
    if (value === 'shipped' || value === 'processing') return 'status-in-progress';
    return 'status-pending';
  }
  stockLabel(stock: number): string { return stock === 0 ? 'Out of stock' : `${stock} units remaining`; }
  stockClass(stock: number): string { return stock === 0 ? 'stock-empty' : 'stock-low'; }
  formatCurrency(amount: number): string { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount); }
  formatDate(value: string): string { const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  formatLastUpdated(value: string | null): string { return value ? new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'; }
  selectedPreset(): DashboardRangePreset { return this.datePickerPreset(); }
  rangeSummary(): string {
    const range = this.range();
    if (range.preset === 'allTime') return 'All time';
    if (!range.startDate || !range.endDate) return 'Date range unavailable';
    const start = new Date(`${range.startDate}T12:00:00`);
    const end = new Date(`${range.endDate}T12:00:00`);
    const day = (date: Date) => date.toLocaleDateString('en-IN', { day: 'numeric' });
    const month = (date: Date) => date.toLocaleDateString('en-IN', { month: 'short' });
    const year = (date: Date) => date.toLocaleDateString('en-IN', { year: 'numeric' });
    if (range.startDate === range.endDate) return start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    if (start.getFullYear() !== end.getFullYear()) return `${day(start)} ${month(start)} ${year(start)} – ${day(end)} ${month(end)} ${year(end)}`;
    if (start.getMonth() !== end.getMonth()) return `${day(start)} ${month(start)} – ${day(end)} ${month(end)} ${year(end)}`;
    return `${day(start)}–${day(end)} ${month(end)} ${year(end)}`;
  }
  paymentLabel(method: string): string { return method === 'upi' ? 'UPI demo' : 'COD'; }
}

