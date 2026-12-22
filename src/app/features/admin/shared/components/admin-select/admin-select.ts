import { Component, ElementRef, HostListener, input, output, ViewChild } from '@angular/core';

export interface AdminSelectOption { value: string; label: string; }

/** Accessible custom select. Native popover puts the menu in the top layer, above Lenis/table overflow. */
@Component({
  selector: 'app-admin-select',
  standalone: true,
  template: `
    <div class="admin-select-root">
      <button #trigger class="admin-select-trigger" type="button" role="combobox" [attr.aria-label]="label()" aria-haspopup="listbox" [attr.aria-expanded]="opened" (click)="toggle()" (keydown)="onTriggerKeydown($event)">
        <span class="truncate">{{ selectedLabel() }}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5"/></svg>
      </button>
      <div #panel popover="manual" class="admin-select-panel" role="listbox" [attr.aria-label]="label()" data-lenis-prevent>
        @for (option of options(); track option.value; let index = $index) {
          <button #optionButton class="admin-select-option" type="button" role="option" [attr.aria-selected]="option.value === value()" [class.is-selected]="option.value === value()" (click)="choose(option.value)" (keydown)="onOptionKeydown($event, index)">{{ option.label }}</button>
        }
      </div>
    </div>
  `,
  styles: [`
    :host{display:block;min-width:0}.admin-select-root{min-width:0}.admin-select-trigger{display:flex;width:100%;min-width:0;min-height:38px;align-items:center;justify-content:space-between;gap:8px;border:1px solid var(--admin-border);border-radius:7px;background:var(--admin-elevated);padding:0 10px;color:var(--admin-text);font:inherit;font-size:11px;text-align:left;cursor:pointer;transition:border-color 150ms ease,background-color 150ms ease}.admin-select-trigger:hover,.admin-select-trigger[aria-expanded=true]{border-color:var(--admin-accent)}.admin-select-trigger:focus-visible,.admin-select-option:focus-visible{outline:2px solid var(--admin-focus);outline-offset:2px}.admin-select-trigger svg{width:14px;height:14px;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:1.6}.admin-select-panel{display:none;position:fixed;z-index:9999;max-height:min(280px,60vh);overflow-y:auto;overscroll-behavior-y:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;inset:auto;margin:0;border:1px solid var(--admin-border);border-radius:8px;background:var(--admin-surface);padding:4px;box-shadow:var(--admin-shadow);color:var(--admin-text);opacity:0;transform:scale(.98);transition:opacity 130ms ease,transform 130ms ease,display 130ms allow-discrete}.admin-select-panel:popover-open,.admin-select-panel.is-fallback-open{display:block;opacity:1;transform:scale(1)}@starting-style{.admin-select-panel:popover-open{opacity:0;transform:scale(.98)}}.admin-select-option{display:flex;width:100%;min-height:33px;align-items:center;border:0;border-radius:5px;background:transparent;padding:0 9px;color:var(--admin-muted);font:inherit;font-size:11px;text-align:left;cursor:pointer}.admin-select-option:hover,.admin-select-option:focus-visible{background:var(--admin-hover);color:var(--admin-text)}.admin-select-option.is-selected{background:var(--admin-active);color:var(--admin-accent);font-weight:600}@media(prefers-reduced-motion:reduce){.admin-select-trigger,.admin-select-panel{transition:none}}
  `],
})
export class AdminSelect {
  @ViewChild('trigger', { static: true }) private trigger!: ElementRef<HTMLButtonElement>;
  @ViewChild('panel', { static: true }) private panel!: ElementRef<HTMLDivElement>;
  readonly label = input.required<string>();
  readonly options = input.required<readonly AdminSelectOption[]>();
  readonly value = input.required<string>();
  readonly valueChange = output<string>();
  private opened = false;

  selectedLabel(): string { return this.options().find((option) => option.value === this.value())?.label ?? this.options()[0]?.label ?? ''; }
  toggle(): void { this.opened ? this.close(true) : this.show(); }
  show(): void {
    const panel = this.panel.nativeElement;
    if (this.opened) return;
    this.opened = true;
    if (typeof panel.showPopover === 'function') panel.showPopover();
    else { panel.classList.add('is-fallback-open'); panel.style.display = 'block'; }
    const rect = this.trigger.nativeElement.getBoundingClientRect();
    const height = Math.min(panel.scrollHeight || 180, window.innerHeight * 0.6);
    const top = rect.bottom + height + 8 <= window.innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - height - 4);
    panel.style.top = `${top}px`;
    panel.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8))}px`;
    panel.style.width = `${rect.width}px`;
    queueMicrotask(() => this.focusSelected());
  }
  choose(value: string): void { this.valueChange.emit(value); this.close(true); }
  close(restoreFocus: boolean): void {
    if (!this.opened) return;
    this.opened = false;
    if (typeof this.panel.nativeElement.hidePopover === 'function' && this.panel.nativeElement.matches(':popover-open')) this.panel.nativeElement.hidePopover();
    else { this.panel.nativeElement.classList.remove('is-fallback-open'); this.panel.nativeElement.style.display = 'none'; }
    if (restoreFocus) queueMicrotask(() => this.trigger.nativeElement.focus({ preventScroll: true }));
  }
  onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.show(); }
  }
  onOptionKeydown(event: KeyboardEvent, index: number): void {
    const buttons = [...this.panel.nativeElement.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    if (event.key === 'Escape') { event.preventDefault(); this.close(true); }
    else if (event.key === 'Tab') { window.setTimeout(() => this.close(false), 0); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault(); buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    } else if (event.key === 'Home') { event.preventDefault(); buttons[0]?.focus(); }
    else if (event.key === 'End') { event.preventDefault(); buttons.at(-1)?.focus(); }
  }
  @HostListener('document:pointerdown', ['$event']) onDocumentPointer(event: PointerEvent): void {
    const target = event.target as Node | null;
    if (this.opened && target && !this.trigger.nativeElement.contains(target) && !this.panel.nativeElement.contains(target)) this.close(false);
  }
  @HostListener('document:keydown', ['$event']) onDocumentEscape(event: KeyboardEvent): void { if (this.opened && event.key === 'Escape') this.close(true); }
  @HostListener('window:resize') onResize(): void { if (this.opened) this.close(false); }
  private focusSelected(): void {
    const option = [...this.panel.nativeElement.querySelectorAll<HTMLButtonElement>('[role="option"]')].find((button) => button.getAttribute('aria-selected') === 'true');
    (option ?? this.panel.nativeElement.querySelector<HTMLButtonElement>('[role="option"]'))?.focus();
  }
}
