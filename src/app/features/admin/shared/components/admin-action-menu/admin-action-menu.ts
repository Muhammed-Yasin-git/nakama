import { Component, ElementRef, HostListener, input, output, ViewChild } from '@angular/core';

export interface AdminActionMenuItem { id: string; label: string; destructive?: boolean; }

/** Top-layer row menu avoids clipping in the independently scrolling admin table. */
@Component({
  selector: 'app-admin-action-menu',
  standalone: true,
  template: `
    <button #trigger class="action-trigger" type="button" [attr.aria-label]="label()" aria-haspopup="menu" [attr.aria-expanded]="opened" (click)="toggle()" (keydown)="onTriggerKeydown($event)">
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="4" cy="10" r="1.2"/><circle cx="10" cy="10" r="1.2"/><circle cx="16" cy="10" r="1.2"/></svg>
    </button>
    <div #panel popover="manual" class="action-panel" role="menu" [attr.aria-label]="label()">
      @for (item of items(); track item.id; let index = $index) {
        <button #menuItem type="button" role="menuitem" class="action-item" [class.destructive]="item.destructive" (click)="choose(item.id)" (keydown)="onItemKeydown($event, index)">{{ item.label }}</button>
      }
    </div>
  `,
  styles: [`
    :host{display:inline-block}.action-trigger{display:grid;width:30px;height:30px;place-items:center;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--admin-muted);cursor:pointer;transition:color 150ms ease,border-color 150ms ease,background-color 150ms ease}.action-trigger:hover,.action-trigger[aria-expanded=true]{border-color:var(--admin-border);background:var(--admin-hover);color:var(--admin-accent)}.action-trigger:focus-visible,.action-item:focus-visible{outline:2px solid var(--admin-focus);outline-offset:2px}.action-trigger svg{width:17px;height:17px;fill:currentColor}.action-panel{display:none;position:fixed;z-index:10000;inset:auto;width:164px;margin:0;border:1px solid var(--admin-border);border-radius:9px;background:var(--admin-surface);padding:4px;box-shadow:var(--admin-shadow);color:var(--admin-text);opacity:0;transform:scale(.98);transition:opacity 130ms ease,transform 130ms ease,display 130ms allow-discrete}.action-panel:popover-open,.action-panel.is-fallback-open{display:block;opacity:1;transform:scale(1)}@starting-style{.action-panel:popover-open{opacity:0;transform:scale(.98)}}.action-item{display:block;width:100%;min-height:34px;border:0;border-radius:6px;background:transparent;padding:0 9px;color:var(--admin-text);font:inherit;font-size:11px;text-align:left;cursor:pointer}.action-item:hover,.action-item:focus-visible{background:var(--admin-hover)}.action-item.destructive{color:var(--admin-warning)}@media(prefers-reduced-motion:reduce){.action-trigger,.action-panel{transition:none}}
  `],
})
export class AdminActionMenu {
  @ViewChild('trigger', { static: true }) private trigger!: ElementRef<HTMLButtonElement>;
  @ViewChild('panel', { static: true }) private panel!: ElementRef<HTMLDivElement>;
  readonly label = input.required<string>();
  readonly items = input.required<readonly AdminActionMenuItem[]>();
  readonly selected = output<string>();
  opened = false;

  toggle(): void { this.opened ? this.close(true) : this.show(); }
  show(): void {
    const panel = this.panel.nativeElement;
    if (this.opened) return;
    this.opened = true;
    if (typeof panel.showPopover === 'function') panel.showPopover();
    else { panel.classList.add('is-fallback-open'); panel.style.display = 'block'; }
    const rect = this.trigger.nativeElement.getBoundingClientRect();
    const width = 164;
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    const top = rect.bottom + panel.offsetHeight + 8 <= window.innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - panel.offsetHeight - 4);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    queueMicrotask(() => this.panel.nativeElement.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus());
  }
  choose(id: string): void { this.selected.emit(id); this.close(true); }
  close(restore: boolean): void {
    if (!this.opened) return;
    this.opened = false;
    if (typeof this.panel.nativeElement.hidePopover === 'function' && this.panel.nativeElement.matches(':popover-open')) this.panel.nativeElement.hidePopover();
    else { this.panel.nativeElement.classList.remove('is-fallback-open'); this.panel.nativeElement.style.display = 'none'; }
    if (restore) queueMicrotask(() => this.trigger.nativeElement.focus({ preventScroll: true }));
  }
  onTriggerKeydown(event: KeyboardEvent): void { if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.show(); } }
  onItemKeydown(event: KeyboardEvent, index: number): void {
    const items = [...this.panel.nativeElement.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    if (event.key === 'Escape') { event.preventDefault(); this.close(true); }
    else if (event.key === 'Tab') { window.setTimeout(() => this.close(false), 0); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus(); }
    else if (event.key === 'Home') { event.preventDefault(); items[0]?.focus(); }
    else if (event.key === 'End') { event.preventDefault(); items.at(-1)?.focus(); }
  }
  @HostListener('document:pointerdown', ['$event']) onPointerDown(event: PointerEvent): void {
    const target = event.target as Node | null;
    if (this.opened && target && !this.panel.nativeElement.contains(target) && !this.trigger.nativeElement.contains(target)) this.close(false);
  }
  @HostListener('document:keydown', ['$event']) onEscape(event: KeyboardEvent): void { if (this.opened && event.key === 'Escape') this.close(true); }
  @HostListener('window:resize') onResize(): void { if (this.opened) this.close(false); }
}
