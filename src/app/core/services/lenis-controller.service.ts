
import { Injectable } from '@angular/core';
import type Lenis from 'lenis';

@Injectable({ providedIn: 'root' })
export class LenisControllerService {
  private instance: Lenis | null = null;

  setInstance(instance: Lenis): void {
    this.instance = instance;
  }

  clearInstance(instance: Lenis): void {
    if (this.instance === instance) {
      this.instance = null;
    }
  }

  stop(): void {
    this.instance?.stop();
  }

  start(): void {
    this.instance?.start();
  }

  scrollTo(
    target: string | HTMLElement,
    options?: Parameters<Lenis['scrollTo']>[1],
  ): void {
    this.instance?.scrollTo(target, options);
  }
}
