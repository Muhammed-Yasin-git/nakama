import { AfterViewInit, Component, computed, ElementRef, inject, input, OnChanges, OnDestroy, signal, SimpleChanges, ViewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { gsap } from 'gsap';
import type { RevenuePoint } from '../../models/admin-dashboard.models';

interface PlottedPoint extends RevenuePoint { x: number; y: number; }

@Component({
  selector: 'app-revenue-chart',
  standalone: true,
  template: `
      <div class="revenue-chart" aria-label="Collected revenue over the selected period">
        <header class="chart-summary"><span>Collected in selected period</span><strong>{{ formatCurrency(totalRevenue()) }}</strong></header>
        @if (!hasRevenue()) { <p class="chart-zero-note" role="status">No collected revenue in this period.</p> }
        <svg #chartSvg class="block h-[185px] w-full overflow-visible text-admin-muted" viewBox="0 0 680 230" role="img" aria-labelledby="revenue-chart-title revenue-chart-description" preserveAspectRatio="none">
          <title id="revenue-chart-title">Collected revenue overview</title>
          <desc id="revenue-chart-description">Revenue is based only on successful simulated UPI orders. Current order records do not include a payment timestamp, so order creation time is used.</desc>
          <defs><linearGradient id="nakama-revenue-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--admin-accent)" stop-opacity=".25"/><stop offset="100%" stop-color="var(--admin-accent)" stop-opacity=".015"/></linearGradient></defs>
          @for (line of gridLines(); track line.y) { <line x1="52" [attr.y1]="line.y" x2="670" [attr.y2]="line.y" stroke="var(--admin-border)" stroke-width="1"/> <text x="0" [attr.y]="line.y + 4" class="chart-axis-label">{{ line.label }}</text> }
          @if (hasRevenue() && areaPath()) { <path [attr.d]="areaPath()" fill="url(#nakama-revenue-fill)"/> }
          @if (linePath()) { <path class="revenue-line" [attr.d]="linePath()" fill="none" stroke="var(--admin-accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/> }
          @for (point of plottedPoints(); track point.key; let i = $index) {
            <g class="chart-point" tabindex="0" role="img" [attr.aria-label]="point.label + ': ' + formatCurrency(point.amount)" (mouseenter)="activeIndex.set(i)" (mouseleave)="activeIndex.set(null)" (focus)="activeIndex.set(i)" (blur)="activeIndex.set(null)" (click)="activeIndex.set(i)">
              <circle [attr.cx]="point.x" [attr.cy]="point.y" r="10" fill="transparent"/>
              <circle [attr.cx]="point.x" [attr.cy]="point.y" r="3.5" fill="var(--admin-accent)" stroke="var(--admin-surface)" stroke-width="2"/>
            </g>
          }
          @for (label of axisLabels(); track label.key) { <text [attr.x]="label.x" y="225" text-anchor="middle" class="chart-axis-label">{{ label.label }}</text> }
        </svg>
        @if (activePoint(); as point) { <div class="chart-tooltip" role="status"><strong>{{ point.label }}</strong><span>{{ formatCurrency(point.amount) }}</span></div> }
      </div>
  `,
  styles: [`.revenue-chart{position:relative;min-width:0}.chart-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:-4px 0 2px;color:var(--admin-muted);font:400 11px var(--font-body)}.chart-summary strong{color:var(--admin-text);font:600 16px/1.2 var(--font-admin-heading);font-variant-numeric:tabular-nums}.chart-zero-note{position:absolute;z-index:1;top:28px;right:0;margin:0;color:var(--admin-muted);font:11px var(--font-body)}.chart-axis-label{fill:var(--admin-muted);font:10px var(--font-body)}.chart-point{cursor:crosshair;outline:none}.chart-point:focus circle:last-child{stroke:var(--admin-focus);stroke-width:3}.revenue-line{transition:opacity 250ms ease}.chart-tooltip{display:flex;justify-content:space-between;gap:16px;margin-top:4px;border-left:2px solid var(--admin-accent);padding:5px 8px;color:var(--admin-muted);font-size:11px}.chart-tooltip strong{color:var(--admin-text);font-weight:500}`],
})
export class RevenueChart implements AfterViewInit, OnChanges, OnDestroy {
  private readonly document = inject(DOCUMENT);
  readonly points = input.required<RevenuePoint[]>();
  readonly timelineStart = input<string | null>(null);
  readonly timelineEnd = input<string | null>(null);
  readonly activeIndex = signal<number | null>(null);
  @ViewChild('chartSvg') private chartSvg?: ElementRef<SVGSVGElement>;
  private context?: gsap.Context;
  private ready = false;
  readonly hasRevenue = computed(() => this.points().some((point) => point.amount > 0));
  readonly totalRevenue = computed(() => this.points().reduce((total, point) => total + point.amount, 0));
  readonly displayPoints = computed(() => this.points().length ? this.reduceForDisplay(this.points()) : this.createZeroBaseline());
  readonly gridLines = computed(() => {
    const maximum = Math.max(...this.displayPoints().map((point) => point.amount), 0);
    if (maximum === 0) return [{ y: 198, label: this.formatCurrency(0) }];
    return [0, 1, 2, 3].map((index) => {
      const value = maximum * (3 - index) / 3;
      return { y: 24 + index * 58, label: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 0 }).format(value) };
    });
  });

  readonly plottedPoints = computed<PlottedPoint[]>(() => {
    const source = this.displayPoints();
    const max = Math.max(...source.map((point) => point.amount), 1);
    return source.map((point, index) => ({
      ...point,
      x: source.length < 2 ? 360 : 52 + (index * 618) / (source.length - 1),
      y: 198 - (point.amount / max) * 174,
    }));
  });
  readonly linePath = computed(() => this.plottedPoints().map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' '));
  readonly areaPath = computed(() => { const points = this.plottedPoints(); return points.length ? `${this.linePath()} L ${points.at(-1)!.x} 198 L ${points[0].x} 198 Z` : ''; });
  readonly axisLabels = computed(() => {
    const points = this.plottedPoints();
    if (points.length <= 5) return points.map((point) => ({ key: point.key, label: point.label, x: point.x }));
    const indexes = [0, Math.round((points.length - 1) / 3), Math.round(((points.length - 1) * 2) / 3), points.length - 1];
    return [...new Set(indexes)].map((index) => ({ key: points[index].key, label: points[index].label, x: points[index].x }));
  });
  readonly activePoint = computed(() => { const index = this.activeIndex(); return index === null ? null : this.plottedPoints()[index] ?? null; });

  ngAfterViewInit(): void { this.ready = true; this.animateChart(); }
  ngOnChanges(changes: SimpleChanges): void { if ((changes['points'] || changes['timelineStart'] || changes['timelineEnd']) && this.ready) this.animateChart(); }
  ngOnDestroy(): void { this.context?.revert(); this.context = undefined; }

  private animateChart(): void {
    if (!this.chartSvg || (this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false)) return;
    this.context?.revert();
    this.context = gsap.context(() => gsap.fromTo(this.chartSvg!.nativeElement, { autoAlpha: 0.72 }, { autoAlpha: 1, duration: 0.28, ease: 'power1.out' }), this.chartSvg.nativeElement);
  }

  private createZeroBaseline(): RevenuePoint[] {
    const startKey = this.timelineStart();
    const endKey = this.timelineEnd();
    if (!startKey || !endKey) return [{ key: 'all-time-zero', label: 'All time', amount: 0 }];
    const start = new Date(`${startKey}T12:00:00`);
    const end = new Date(`${endKey}T12:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return [{ key: 'all-time-zero', label: 'Selected period', amount: 0 }];
    const daySpan = Math.round((end.getTime() - start.getTime()) / 86_400_000);
    const mode = daySpan > 1095 ? 'quarter' : daySpan > 60 ? 'month' : 'day';
    const points: RevenuePoint[] = [];
    const cursor = new Date(start);
    for (let index = 0; cursor <= end && index < 60; index += 1) {
      const label = mode === 'quarter'
        ? cursor.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
        : mode === 'month'
          ? cursor.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
          : cursor.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      const key = mode === 'quarter'
        ? `${cursor.getFullYear()}-q${Math.floor(cursor.getMonth() / 3)}`
        : mode === 'month'
          ? `${cursor.getFullYear()}-${cursor.getMonth()}`
          : `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
      points.push({ key, label, amount: 0 });
      if (mode === 'quarter') cursor.setMonth(cursor.getMonth() + 3);
      else if (mode === 'month') cursor.setMonth(cursor.getMonth() + 1);
      else cursor.setDate(cursor.getDate() + 1);
    }
    return points.length ? points : [{ key: 'selected-zero', label: 'Selected period', amount: 0 }];
  }

  private reduceForDisplay(source: RevenuePoint[]): RevenuePoint[] {
    if (source.length <= 60) return source;
    // Retain interval totals while bounding SVG nodes for long All time selections.
    const step = Math.ceil(source.length / 60);
    const reduced: RevenuePoint[] = [];
    for (let index = 0; index < source.length; index += step) {
      const chunk = source.slice(index, index + step);
      reduced.push({ key: chunk[0].key, label: chunk.length > 1 ? `${chunk[0].label}–${chunk.at(-1)!.label}` : chunk[0].label, amount: chunk.reduce((sum, point) => sum + point.amount, 0) });
    }
    return reduced;
  }

  formatCurrency(amount: number): string { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount); }
}

