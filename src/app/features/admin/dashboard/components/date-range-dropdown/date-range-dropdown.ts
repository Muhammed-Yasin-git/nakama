import { Component, ElementRef, HostListener, input, output, signal, ViewChild } from '@angular/core';
import type { DashboardRangePreset } from '../../models/admin-dashboard.models';

const RANGE_OPTIONS: ReadonlyArray<{ value: DashboardRangePreset; label: string }> = [
  { value: 'today', label: 'Today' }, { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7Days', label: 'Last 7 days' }, { value: 'last30Days', label: 'Last 30 days' },
  { value: 'thisMonth', label: 'This month' }, { value: 'thisYear', label: 'This year' },
  { value: 'allTime', label: 'All time' }, { value: 'custom', label: 'Custom range' },
];

/** Small local dropdown keeps date-range interaction accessible without another overlay dependency. */
@Component({
  selector: 'app-date-range-dropdown',
  standalone: true,
  template: `
    <div #root class="date-range-picker">
      <span class="date-range-label" id="admin-date-range-label">Date range</span>
      <button #trigger class="date-range-trigger" type="button" aria-haspopup="listbox" [attr.aria-expanded]="isOpen()" aria-labelledby="admin-date-range-label admin-date-range-value" (click)="toggle()" (keydown)="onTriggerKeydown($event)">
        <svg class="date-calendar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>
        <span id="admin-date-range-value">{{ selectedLabel() }}</span>
        <svg class="date-chevron" [class.is-open]="isOpen()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      @if (isOpen()) {
        <div class="date-range-menu" role="listbox" aria-labelledby="admin-date-range-label" data-lenis-prevent (keydown)="onMenuKeydown($event)">
          @for (option of options; track option.value; let index = $index) {
            <button class="date-range-option" type="button" role="option" [attr.aria-selected]="selected() === option.value" [attr.tabindex]="activeIndex() === index ? 0 : -1" [class.is-selected]="selected() === option.value" [attr.data-option-index]="index" (click)="choose(option.value)">
              <span>{{ option.label }}</span>
              @if (selected() === option.value) { <svg class="date-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg> }
            </button>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './date-range-dropdown.css',
})
export class DateRangeDropdown {
  readonly selected = input.required<DashboardRangePreset>();
  readonly presetChange = output<DashboardRangePreset>();
  readonly options = RANGE_OPTIONS;
  readonly isOpen = signal(false);
  readonly activeIndex = signal(2);
  @ViewChild('root') private root?: ElementRef<HTMLElement>;
  @ViewChild('trigger') private trigger?: ElementRef<HTMLButtonElement>;

  selectedLabel(): string { return RANGE_OPTIONS.find((option) => option.value === this.selected())?.label ?? 'Last 7 days'; }

  toggle(): void { this.isOpen() ? this.close(false) : this.open(); }

  open(): void {
    this.activeIndex.set(Math.max(0, RANGE_OPTIONS.findIndex((option) => option.value === this.selected())));
    this.isOpen.set(true);
    queueMicrotask(() => this.focusOption(this.activeIndex()));
  }

  choose(value: DashboardRangePreset): void {
    this.presetChange.emit(value);
    this.close(true);
  }

  onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); this.open(); }
  }

  onMenuKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const current = this.activeIndex();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? RANGE_OPTIONS.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + RANGE_OPTIONS.length) % RANGE_OPTIONS.length;
    this.activeIndex.set(next);
    queueMicrotask(() => this.focusOption(next));
  }

  @HostListener('document:pointerdown', ['$event'])
  onOutsidePointerDown(event: PointerEvent): void {
    if (this.isOpen() && !this.root?.nativeElement.contains(event.target as Node)) this.close(false);
  }

  @HostListener('document:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (!this.isOpen()) return;
    event.preventDefault();
    this.close(true);
  }

  private focusOption(index: number): void {
    this.root?.nativeElement.querySelector<HTMLButtonElement>(`[data-option-index="${index}"]`)?.focus({ preventScroll: true });
  }

  private close(restoreFocus: boolean): void {
    this.isOpen.set(false);
    if (restoreFocus) queueMicrotask(() => this.trigger?.nativeElement.focus({ preventScroll: true }));
  }
}

