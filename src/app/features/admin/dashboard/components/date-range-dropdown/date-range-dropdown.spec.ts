import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DateRangeDropdown } from './date-range-dropdown';

describe('DateRangeDropdown', () => {
  afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

  it('opens from the trigger, highlights the selected option, and emits a chosen preset', async () => {
    TestBed.configureTestingModule({ imports: [DateRangeDropdown] });
    const fixture = TestBed.createComponent(DateRangeDropdown);
    fixture.componentRef.setInput('selected', 'last7Days');
    fixture.detectChanges();
    const changes: string[] = [];
    fixture.componentInstance.presetChange.subscribe((value) => changes.push(value));
    const trigger = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!;
    trigger.click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect((fixture.nativeElement as HTMLElement).querySelector('[aria-selected="true"]')?.textContent).toContain('Last 7 days');
    (fixture.nativeElement as HTMLElement).querySelector('[data-option-index="7"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(changes).toEqual(['custom']);
    expect((fixture.nativeElement as HTMLElement).querySelector('.date-range-menu')).toBeNull();
    fixture.destroy();
  });

  it('moves active focus with arrow keys and closes Escape with focus restored to the trigger', async () => {
    TestBed.configureTestingModule({ imports: [DateRangeDropdown] });
    const fixture = TestBed.createComponent(DateRangeDropdown);
    fixture.componentRef.setInput('selected', 'last7Days');
    fixture.detectChanges();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!;
    fixture.componentInstance.open();
    fixture.detectChanges();
    await Promise.resolve();
    expect(document.activeElement?.getAttribute('data-option-index')).toBe('2');
    (fixture.nativeElement as HTMLElement).querySelector('.date-range-menu')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    await Promise.resolve();
    expect(document.activeElement?.getAttribute('data-option-index')).toBe('3');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await Promise.resolve();
    expect(fixture.componentInstance.isOpen()).toBe(false);
    expect(document.activeElement).toBe(trigger);
    fixture.destroy();
  });

  it('dismisses on outside pointer without stealing focus', () => {
    TestBed.configureTestingModule({ imports: [DateRangeDropdown] });
    const fixture = TestBed.createComponent(DateRangeDropdown);
    fixture.componentRef.setInput('selected', 'today');
    fixture.detectChanges();
    fixture.componentInstance.open();
    fixture.detectChanges();
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.isOpen()).toBe(false);
    expect(document.activeElement).toBe(outside);
    outside.remove();
    fixture.destroy();
  });
});

