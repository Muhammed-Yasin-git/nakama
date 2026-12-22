import { TestBed } from '@angular/core/testing';
import type Lenis from 'lenis';
import { gsap } from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_LENIS_FACTORY, AdminLenisService } from './admin-lenis.service';

describe('AdminLenisService', () => {
  let instance: { raf: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> };
  let factory: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    instance = { raf: vi.fn(), start: vi.fn(), stop: vi.fn(), destroy: vi.fn() };
    factory = vi.fn(() => instance as unknown as Lenis);
    TestBed.configureTestingModule({ providers: [AdminLenisService, { provide: ADMIN_LENIS_FACTORY, useValue: factory }] });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('creates Lenis for the provided wrapper and content with the requested configuration', () => {
    const service = TestBed.inject(AdminLenisService);
    const wrapper = document.createElement('main');
    const content = document.createElement('div');
    service.create(wrapper, content);
    expect(factory).toHaveBeenCalledWith({ wrapper, content, smoothWheel: true, lerp: 0.1, autoRaf: false, syncTouch: false });
    service.destroy();
  });

  it('registers a GSAP ticker callback and converts its seconds timestamp to Lenis milliseconds', () => {
    const add = vi.spyOn(gsap.ticker, 'add');
    const service = TestBed.inject(AdminLenisService);
    service.create(document.createElement('main'), document.createElement('div'));
    expect(add).toHaveBeenCalledOnce();
    const tickerCallback = add.mock.calls[0][0] as (time: number) => void;
    tickerCallback(1.25);
    expect(instance.raf).toHaveBeenCalledWith(1250);
    service.destroy();
  });

  it('removes the ticker callback and destroys its instance on cleanup', () => {
    const add = vi.spyOn(gsap.ticker, 'add');
    const remove = vi.spyOn(gsap.ticker, 'remove');
    const service = TestBed.inject(AdminLenisService);
    service.create(document.createElement('main'), document.createElement('div'));
    service.destroy();
    expect(remove).toHaveBeenCalledWith(add.mock.calls[0][0]);
    expect(instance.destroy).toHaveBeenCalledOnce();
    service.destroy();
    expect(instance.destroy).toHaveBeenCalledOnce();
  });
});
