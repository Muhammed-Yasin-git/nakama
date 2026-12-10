
import {
  AfterViewInit,
  Component,
  OnDestroy,
  signal,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements AfterViewInit, OnDestroy {
  protected readonly title = signal('nakama');

  private lenis?: Lenis;

  private updateLenis = (time: number): void => {
    this.lenis?.raf(time * 1000);
  };

  ngAfterViewInit(): void {
    gsap.registerPlugin(ScrollTrigger);

    this.lenis = new Lenis({
      autoRaf: false,
      smoothWheel: true,
      lerp: 0.1,
    });

    this.lenis.on('scroll', ScrollTrigger.update);

    gsap.ticker.add(this.updateLenis);

    gsap.ticker.lagSmoothing(0);
  }

  ngOnDestroy(): void {
    gsap.ticker.remove(this.updateLenis);

    this.lenis?.off('scroll', ScrollTrigger.update);
    this.lenis?.destroy();
  }
}
