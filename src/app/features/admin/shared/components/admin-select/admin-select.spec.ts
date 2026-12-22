import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AdminSelect } from './admin-select';

describe('AdminSelect', () => {
  afterEach(() => TestBed.resetTestingModule());

  function create() {
    TestBed.configureTestingModule({ imports: [AdminSelect] });
    const fixture = TestBed.createComponent(AdminSelect);
    fixture.componentRef.setInput('label', 'Saga');
    fixture.componentRef.setInput('options', Array.from({ length: 20 }, (_, index) => ({ value: `${index}`, label: `Saga ${index}` })));
    fixture.componentRef.setInput('value', '0');
    fixture.detectChanges();
    return fixture;
  }

  it('marks the actual scrollable panel as Lenis-prevented and contains nested scroll at viewport height', () => {
    const fixture = create();
    const panel = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.admin-select-panel')!;
    expect(panel.hasAttribute('data-lenis-prevent')).toBe(true);
    const computed = getComputedStyle(panel);
    expect(computed.maxHeight).toContain('280px');
    expect(computed.overflowY).toBe('auto');
    expect(computed.overscrollBehaviorY).toBe('contain');
    expect(computed.touchAction).toBe('pan-y');
  });

  it('retains keyboard option focus, Escape dismissal, and outside-click dismissal', async () => {
    const fixture = create();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('.admin-select-trigger')!;
    const panel = root.querySelector<HTMLElement>('.admin-select-panel')!;
    trigger.click();
    await Promise.resolve();
    expect(panel.style.display).toBe('block');
    const options = panel.querySelectorAll<HTMLButtonElement>('[role="option"]');
    expect(document.activeElement).toBe(options[0]);

    fixture.componentInstance.onOptionKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }), 0);
    expect(document.activeElement).toBe(options[1]);
    fixture.componentInstance.onOptionKeydown(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }), 1);
    expect(panel.style.display).toBe('none');

    trigger.click();
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(panel.style.display).toBe('none');
  });

  it('emits the selected value and closes the dropdown', () => {
    const fixture = create();
    let selected = '';
    fixture.componentInstance.valueChange.subscribe((value) => selected = value);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.admin-select-trigger')!.click();
    fixture.componentInstance.choose('1');
    expect(selected).toBe('1');
    const panel = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.admin-select-panel')!;
    expect(panel.classList.contains('is-fallback-open') || panel.matches(':popover-open')).toBe(false);
  });
});
