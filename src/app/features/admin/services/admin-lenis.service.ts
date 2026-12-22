import { inject, Injectable, InjectionToken } from '@angular/core';
import Lenis from 'lenis';
import { gsap } from 'gsap';

type AdminLenisOptions = NonNullable<ConstructorParameters<typeof Lenis>[0]>;
type AdminLenisFactory = (options: AdminLenisOptions) => Lenis;

/** Injectable seam keeps the real Lenis configuration testable without browser scrolling. */
export const ADMIN_LENIS_FACTORY = new InjectionToken<AdminLenisFactory>(
  'ADMIN_LENIS_FACTORY',
  { factory: () => (options) => new Lenis(options) },
);

/** Owns the short-lived Lenis instance used only by the admin workspace scroll region. */
@Injectable({ providedIn: 'root' })
export class AdminLenisService {
  private readonly createLenis = inject(ADMIN_LENIS_FACTORY);
  private instance?: Lenis;

  // GSAP ticker time is seconds; Lenis raf() expects milliseconds.
  private readonly update = (time: number): void => this.instance?.raf(time * 1000);

  create(wrapper: HTMLElement, content: HTMLElement): void {
    this.destroy();
    this.instance = this.createLenis({
      wrapper,
      content,
      smoothWheel: true,
      lerp: 0.1,
      autoRaf: false,
      syncTouch: false,
    });
    gsap.ticker.add(this.update);
  }

  /** Pause only the admin scroll region while a blocking mobile drawer is open. */
  stop(): void {
    this.instance?.stop();
  }

  start(): void {
    this.instance?.start();
  }

  /** Remove the shared ticker callback before destroying the route-scoped instance. */
  destroy(): void {
    if (!this.instance) return;
    gsap.ticker.remove(this.update);
    this.instance.destroy();
    this.instance = undefined;
  }
}
