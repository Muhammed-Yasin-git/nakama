import { DecimalPipe, DOCUMENT } from '@angular/common';
import { AfterViewInit, Component, computed, ElementRef, inject, input, OnChanges, OnDestroy, Renderer2, signal, SimpleChanges, ViewChild } from '@angular/core';
import { gsap } from 'gsap';
import type { DashboardOrderStatus, OrderStatusCount } from '../../models/admin-dashboard.models';

interface RingSegment extends OrderStatusCount { dashArray: string; dashOffset: number; color: string; }
const RADIUS = 43;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const STATUS_COLORS: Record<DashboardOrderStatus, string> = {
  placed: 'var(--admin-info)', confirmed: 'var(--admin-success)', processing: 'var(--admin-accent)',
  shipped: 'var(--admin-warning)', delivered: 'var(--admin-success)', cancelled: 'var(--admin-error)',
};

@Component({
  selector: 'app-order-status-chart',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div class="status-chart-region" title="">
    @if (total() === 0) {
      <div class="flex min-h-[210px] items-center justify-center text-center text-xs text-admin-muted" role="status"><p class="m-0">No orders in this period.</p></div>
    } @else {
      <div class="status-chart-layout">
        <div class="status-ring-wrap">
          <span id="order-status-chart-label" class="sr-only">Chart showing each order status with its order count and percentage. Focus a segment to hear its details.</span>
          <svg #statusChartSvg class="size-full -rotate-90" viewBox="0 0 110 110" role="group" aria-labelledby="order-status-chart-label">
            <circle cx="55" cy="55" [attr.r]="radius" fill="none" stroke="var(--admin-border)" stroke-width="12" pointer-events="none"/>
            @for (segment of segments(); track segment.status) {
              <circle class="status-segment" [class.is-active]="activeStatus() === segment.status" [class.is-dimmed]="activeStatus() !== null && activeStatus() !== segment.status" cx="55" cy="55" [attr.r]="radius" fill="none" [attr.stroke]="segment.color" stroke-width="12" [attr.stroke-dasharray]="segment.dashArray" [attr.stroke-dashoffset]="segment.dashOffset" stroke-linecap="butt" pointer-events="visibleStroke" tabindex="0" role="img" [attr.aria-label]="statusName(segment.status) + ': ' + segment.count + ', ' + (segment.percentage | number:'1.0-0') + ' percent'" (pointerenter)="onSegmentPointerEnter($event, segment.status)" (pointermove)="onSegmentPointerMove($event)" (pointerleave)="onSegmentPointerLeave(segment.status)" (focus)="onSegmentFocus($event, segment.status)" (blur)="onSegmentPointerLeave(segment.status)"/>
            }
          </svg>
          <div class="pointer-events-none absolute inset-0 grid place-content-center text-center"><strong class="font-admin-heading text-[28px] font-semibold tabular-nums leading-none text-admin-text">{{ total() }}</strong><span class="mt-1 text-[11px] font-medium text-admin-muted">Total orders</span></div>
        </div>
        <ul class="status-legend" aria-label="Order statuses">
          @for (segment of segments(); track segment.status) {
            <li class="status-legend-row text-[12px]">
              <span class="status-legend-name text-admin-muted"><span class="size-2.5 shrink-0 rounded-full" [style.background]="segment.color" aria-hidden="true"></span><span>{{ statusName(segment.status) }}</span></span>
              <strong class="status-legend-count font-semibold tabular-nums text-admin-text">{{ segment.count }}</strong>
              <span class="status-legend-percentage tabular-nums text-admin-muted">{{ segment.percentage | number:'1.0-0' }}%</span>
            </li>
          }
        </ul>
      </div>
    }
    <div #floatingTooltip class="status-floating-tooltip" role="tooltip" [attr.aria-hidden]="!tooltipVisible()">
      <div #tooltipSurface class="status-tooltip-surface">
        <div class="status-tooltip-heading"><span class="status-tooltip-indicator" [style.background]="activeSegment()?.color ?? 'transparent'" aria-hidden="true"></span><strong>{{ activeSegment() ? statusName(activeSegment()!.status) : '' }}</strong></div>
        <div class="status-tooltip-divider" aria-hidden="true"></div>
        <dl class="status-tooltip-values">
          <dt>Total orders</dt><dd>{{ activeSegment()?.count ?? '' }}</dd>
          <dt>Percentage</dt><dd class="status-tooltip-percentage">{{ (activeSegment()?.percentage ?? 0) | number:'1.0-0' }}%</dd>
        </dl>
      </div>
    </div>
    </div>
  `,
  styles: [`
    :host{display:block;min-width:0}
    /* The doughnut remains centered above its legend at every card width. */
    .status-chart-layout{display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;gap:14px;min-height:190px;min-width:0;padding-block:8px}
    .status-ring-wrap{position:relative;width:min(100%,180px);aspect-ratio:1;margin-inline:auto;min-width:0}
    .status-ring-wrap svg{display:block;width:100%;height:100%}
    .status-legend{display:grid;width:min(100%,320px);gap:8px;min-width:0;margin:0;padding:0;list-style:none}
    .status-legend-row{display:grid;width:100%;grid-template-columns:minmax(0,1fr) minmax(2rem,auto) minmax(2.6rem,auto);align-items:center;column-gap:10px;min-width:0}
    .status-legend-name{display:flex;min-width:0;align-items:center;gap:7px;white-space:nowrap}
    .status-legend-name>span:last-child{overflow:hidden;text-overflow:ellipsis}
    .status-legend-count,.status-legend-percentage{text-align:right;white-space:nowrap}
    .status-segment{cursor:pointer;outline:none;pointer-events:visibleStroke;transition:opacity 150ms ease,filter 150ms ease,stroke-width 150ms ease}
    .status-segment.is-active,.status-segment:focus{filter:brightness(1.18);stroke-width:15}
    .status-segment.is-dimmed{opacity:.42}
    /* The outer viewport layer owns GSAP x/y while the inner surface owns scale/opacity. */
    .status-floating-tooltip{position:fixed;z-index:10000;top:0;left:0;pointer-events:none;width:176px;max-width:calc(100vw - 16px);opacity:0;visibility:hidden}
    .status-tooltip-surface{box-sizing:border-box;width:100%;border:1px solid var(--admin-border);border-radius:9px;background-color:var(--admin-elevated);padding:12px;box-shadow:var(--admin-shadow);color:var(--admin-text);font-family:var(--font-body);opacity:0;transform:scale(.96);transform-origin:top left}
    .status-tooltip-heading{display:flex;align-items:center;gap:8px;color:var(--admin-text);font-size:13px;font-weight:600;line-height:1.25}
    .status-tooltip-indicator{width:9px;height:9px;flex:0 0 auto;border-radius:50%}
    .status-tooltip-divider{height:1px;margin:10px 0;background:var(--admin-border)}
    .status-tooltip-values{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0;font-size:12px;line-height:1.25}
    .status-tooltip-values dt{color:var(--admin-muted)}
    .status-tooltip-values dd{margin:0;color:var(--admin-text);font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;text-align:right}
    .status-tooltip-values dd.status-tooltip-percentage{color:var(--admin-accent)}
    @media(prefers-reduced-motion:reduce){.status-segment{transition:none}}
  `],
})
export class OrderStatusChart implements AfterViewInit, OnChanges, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);
  readonly counts = input.required<OrderStatusCount[]>();
  readonly activeStatus = signal<DashboardOrderStatus | null>(null);
  readonly tooltipVisible = signal(false);
  readonly tooltipStatus = signal<DashboardOrderStatus | null>(null);
  readonly radius = RADIUS;
  @ViewChild('statusChartSvg') private statusChartSvg?: ElementRef<SVGSVGElement>;
  @ViewChild('floatingTooltip') private floatingTooltip?: ElementRef<HTMLDivElement>;
  @ViewChild('tooltipSurface') private tooltipSurface?: ElementRef<HTMLDivElement>;
  private context?: gsap.Context;
  private tooltipEntrance?: gsap.core.Tween;
  private tooltipExit?: gsap.core.Tween;
  private moveTooltipX?: ReturnType<typeof gsap.quickTo>;
  private moveTooltipY?: ReturnType<typeof gsap.quickTo>;
  private themeObserver?: MutationObserver;
  private reducedMotion = false;
  private hasInitialPosition = false;
  private ready = false;
  readonly total = computed(() => this.counts().reduce((sum, item) => sum + item.count, 0));
  readonly segments = computed<RingSegment[]>(() => {
    let offset = 0;
    return this.counts().map((item) => {
      const length = (item.count / Math.max(this.total(), 1)) * CIRCUMFERENCE;
      const visibleLength = Math.max(0, length - 1.5);
      const segment = { ...item, color: STATUS_COLORS[item.status], dashArray: `${visibleLength} ${CIRCUMFERENCE - visibleLength}`, dashOffset: -offset };
      offset += length;
      return segment;
    });
  });
  readonly activeSegment = computed(() => this.segments().find((segment) => segment.status === this.tooltipStatus()) ?? null);

  ngAfterViewInit(): void {
    this.ready = true;
    this.attachTooltipToViewportLayer();
    this.animateChart();
  }
  ngOnChanges(changes: SimpleChanges): void { if (changes['counts'] && this.ready) this.animateChart(); }
  ngOnDestroy(): void {
    this.context?.revert();
    this.context = undefined;
    this.tooltipEntrance?.kill();
    this.tooltipExit?.kill();
    this.moveTooltipX?.tween.kill();
    this.moveTooltipY?.tween.kill();
    if (this.floatingTooltip) gsap.killTweensOf(this.floatingTooltip.nativeElement);
    if (this.tooltipSurface) gsap.killTweensOf(this.tooltipSurface.nativeElement);
    this.themeObserver?.disconnect();
    this.themeObserver = undefined;
    const tooltip = this.floatingTooltip?.nativeElement;
    if (tooltip?.parentNode === this.document.body) this.renderer.removeChild(this.document.body, tooltip);
  }

  onSegmentPointerEnter(event: PointerEvent, status: DashboardOrderStatus): void {
    const wasVisible = this.tooltipVisible();
    this.activeStatus.set(status);
    this.tooltipStatus.set(status);
    this.positionTooltip(event.clientX, event.clientY, !this.hasInitialPosition);
    this.hasInitialPosition = true;
    this.showTooltip(wasVisible);
  }
  onSegmentPointerMove(event: PointerEvent): void { this.positionTooltip(event.clientX, event.clientY); }
  onSegmentPointerLeave(status: DashboardOrderStatus): void {
    if (this.activeStatus() !== status) return;
    this.activeStatus.set(null);
    this.hideTooltip();
  }
  onSegmentFocus(event: FocusEvent, status: DashboardOrderStatus): void {
    const wasVisible = this.tooltipVisible();
    this.activeStatus.set(status);
    this.tooltipStatus.set(status);
    const rect = (event.currentTarget as SVGCircleElement).getBoundingClientRect();
    this.positionTooltip(rect.right, rect.top + rect.height / 2, !this.hasInitialPosition);
    this.hasInitialPosition = true;
    this.showTooltip(wasVisible);
  }

  private animateChart(): void {
    if (!this.statusChartSvg || (this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false)) return;
    this.context?.revert();
    this.context = gsap.context(() => gsap.fromTo(this.statusChartSvg!.nativeElement, { autoAlpha: 0.78 }, { autoAlpha: 1, duration: 0.25, ease: 'power1.out' }), this.statusChartSvg.nativeElement);
  }

  statusName(status: DashboardOrderStatus): string { return status[0].toUpperCase() + status.slice(1); }

  private attachTooltipToViewportLayer(): void {
    const tooltip = this.floatingTooltip?.nativeElement;
    if (!tooltip || !this.document.body) return;
    const shell = this.document.querySelector<HTMLElement>('.admin-shell');
    this.reducedMotion = this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false;
    if (tooltip.parentNode !== this.document.body) this.renderer.appendChild(this.document.body, tooltip);
    if (shell) {
      this.copyThemeTokens(shell, tooltip);
      const Observer = this.document.defaultView?.MutationObserver;
      if (Observer) {
        this.themeObserver = new Observer(() => this.copyThemeTokens(shell, tooltip));
        this.themeObserver.observe(shell, { attributes: true, attributeFilter: ['data-theme'] });
      }
    }
    if (!this.reducedMotion) {
      this.moveTooltipX = gsap.quickTo(tooltip, 'x', { duration: 0.22, ease: 'power3.out' });
      this.moveTooltipY = gsap.quickTo(tooltip, 'y', { duration: 0.22, ease: 'power3.out' });
    }
  }

  private copyThemeTokens(shell: HTMLElement, tooltip: HTMLElement): void {
    const view = this.document.defaultView;
    if (!view) return;
    const resolved = view.getComputedStyle(shell);
    for (const token of [
      '--admin-elevated', '--admin-border', '--admin-text', '--admin-muted', '--admin-accent', '--admin-shadow',
      '--admin-info', '--admin-success', '--admin-warning', '--admin-error',
    ]) {
      const value = resolved.getPropertyValue(token).trim();
      if (value) this.renderer.setStyle(tooltip, token, value);
    }
  }

  private showTooltip(wasVisible: boolean): void {
    const tooltip = this.floatingTooltip?.nativeElement;
    const surface = this.tooltipSurface?.nativeElement;
    if (!tooltip || !surface) return;
    this.tooltipExit?.kill();
    this.tooltipExit = undefined;
    this.tooltipVisible.set(true);
    if (this.reducedMotion) {
      gsap.set(tooltip, { autoAlpha: 1 });
      gsap.set(surface, { autoAlpha: 1, scale: 1 });
      return;
    }
    gsap.set(tooltip, { autoAlpha: 1 });
    if (!wasVisible) {
      this.tooltipEntrance?.kill();
      this.tooltipEntrance = gsap.fromTo(surface, { autoAlpha: 0, scale: 0.96 }, { autoAlpha: 1, scale: 1, duration: 0.18, ease: 'power3.out', overwrite: true });
    } else {
      gsap.to(surface, { autoAlpha: 1, scale: 1, duration: 0.1, ease: 'power2.out', overwrite: true });
    }
  }

  private hideTooltip(): void {
    const tooltip = this.floatingTooltip?.nativeElement;
    const surface = this.tooltipSurface?.nativeElement;
    if (!tooltip || !surface) return;
    if (this.reducedMotion) {
      this.tooltipVisible.set(false);
      this.tooltipStatus.set(null);
      gsap.set(tooltip, { autoAlpha: 0 });
      gsap.set(surface, { autoAlpha: 0, scale: 0.97 });
      return;
    }
    this.tooltipExit?.kill();
    this.tooltipExit = gsap.to(surface, {
      autoAlpha: 0,
      scale: 0.97,
      duration: 0.15,
      ease: 'power2.out',
      overwrite: true,
      onComplete: () => {
        if (this.activeStatus() !== null) return;
        this.tooltipVisible.set(false);
        this.tooltipStatus.set(null);
        gsap.set(tooltip, { autoAlpha: 0 });
        this.tooltipExit = undefined;
      },
    });
  }

  private positionTooltip(pointerX: number, pointerY: number, immediate = false): void {
    const view = this.document.defaultView;
    if (!view) return;
    // Fixed tooltip dimensions avoid layout reads and Angular signal updates per pointer event.
    const width = 176;
    const height = 112;
    const gap = 14;
    const margin = 8;
    const x = pointerX + gap + width > view.innerWidth - margin ? pointerX - width - gap : pointerX + gap;
    const y = pointerY + gap + height > view.innerHeight - margin ? pointerY - height - gap : pointerY + gap;
    const left = Math.max(margin, Math.min(x, view.innerWidth - width - margin));
    const top = Math.max(margin, Math.min(y, view.innerHeight - height - margin));
    const tooltip = this.floatingTooltip?.nativeElement;
    if (immediate || this.reducedMotion || !this.moveTooltipX || !this.moveTooltipY) {
      if (tooltip) gsap.set(tooltip, { x: left, y: top, force3D: false });
      return;
    }
    this.moveTooltipX(left);
    this.moveTooltipY(top);
  }
}
