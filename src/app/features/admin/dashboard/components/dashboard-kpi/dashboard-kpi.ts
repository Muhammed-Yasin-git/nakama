import { DOCUMENT } from '@angular/common';
import { AfterViewInit, Component, computed, ElementRef, inject, input, OnChanges, OnDestroy, SimpleChanges, ViewChild, signal } from '@angular/core';
import { gsap } from 'gsap';

@Component({
  selector: 'app-dashboard-kpi',
  standalone: true,
  imports: [],
  template: `
    <section class="dashboard-kpi-card" [attr.aria-labelledby]="titleId()">
      <header class="flex min-w-0 items-start justify-between gap-3">
        <h2 class="m-0 pt-1 text-[13px] font-medium leading-tight text-admin-muted" [id]="titleId()">{{ title() }}</h2>
        <span class="kpi-icon-shell" aria-hidden="true">
          @switch (icon()) {
            @case ('revenue') { <svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2M7 3h10"/></svg> }
            @case ('orders') { <svg viewBox="0 0 24 24"><path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg> }
            @case ('customers') { <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/></svg> }
            @case ('products') { <svg viewBox="0 0 24 24"><path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4Z"/><path d="M5 17a2 2 0 0 0 2 2M9 8h6M9 12h6"/></svg> }
          }
        </span>
      </header>
      <strong #valueNode class="kpi-value" aria-live="polite">{{ formattedValue() }}</strong>
    </section>
  `,
  styles: [`:host{display:block;min-width:0}.dashboard-kpi-card{box-sizing:border-box;display:flex;min-height:106px;height:100%;flex-direction:column;border:1px solid var(--admin-border);border-radius:12px;background:var(--admin-surface);padding:12px 14px;transition:border-color 160ms ease,box-shadow 160ms ease}.dashboard-kpi-card:hover{border-color:color-mix(in srgb,var(--admin-accent) 48%,var(--admin-border));box-shadow:var(--admin-shadow)}.kpi-icon-shell{display:grid;width:32px;height:32px;flex:0 0 auto;place-items:center;border:1px solid color-mix(in srgb,var(--admin-accent) 34%,var(--admin-border));border-radius:8px;background:var(--admin-active);color:var(--admin-accent)}.kpi-icon-shell svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.45;stroke-linecap:round;stroke-linejoin:round}.kpi-value{display:block;margin-top:7px;color:var(--admin-text);font:600 31px/1.1 var(--font-admin-heading);font-variant-numeric:tabular-nums}@media(prefers-reduced-motion:reduce){.dashboard-kpi-card{transition:none}}`],
})
export class DashboardKpi implements AfterViewInit, OnChanges, OnDestroy {
  private readonly document = inject(DOCUMENT);
  readonly title = input.required<string>();
  readonly titleId = input.required<string>();
  readonly value = input.required<number>();
  readonly icon = input.required<'revenue' | 'orders' | 'customers' | 'products'>();
  readonly currency = input(false);
  // Growth remains available to the dashboard state but is intentionally not presented in KPI cards.
  readonly growth = input<{ label: string; direction: 'up' | 'down' | 'neutral' } | null>(null);
  readonly displayedValue = signal(0);
  readonly formattedValue = computed(() => this.currency()
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(this.displayedValue())
    : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(this.displayedValue()));
  @ViewChild('valueNode') private valueNode?: ElementRef<HTMLElement>;
  private context?: gsap.Context;
  private ready = false;
  private lastTarget: number | null = null;

  ngAfterViewInit(): void { this.ready = true; this.animateValue(this.value()); }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value'] && this.ready) this.animateValue(this.value());
  }

  ngOnDestroy(): void { this.context?.revert(); this.context = undefined; }

  private animateValue(target: number): void {
    if (!Number.isFinite(target) || this.lastTarget === target) return;
    this.lastTarget = target;
    const reducedMotion = this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false;
    this.context?.revert();
    if (reducedMotion || !this.valueNode) { this.displayedValue.set(target); return; }
    const counter = { value: this.displayedValue() };
    this.context = gsap.context(() => {
      gsap.to(counter, {
        value: target,
        duration: 0.7,
        ease: 'power2.out',
        onUpdate: () => this.displayedValue.set(Math.round(counter.value)),
      });
    }, this.valueNode.nativeElement);
  }
}

