import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

@Component({
  selector: 'app-hero',
  imports: [],
  templateUrl: './hero.html',
  styleUrl: './hero.css',
})
export class Hero implements AfterViewInit, OnDestroy {
  @ViewChild('heroSection', { static: true })
  heroSection!: ElementRef<HTMLElement>;

  private animationContext?: gsap.Context;

  ngAfterViewInit(): void {
    const section = this.heroSection.nativeElement;

    gsap.registerPlugin(ScrollTrigger);

    this.animationContext = gsap.context(() => {
      // 1. Initial hero entrance animation
      const timeline = gsap.timeline({
        defaults: {
          ease: 'power3.out',
        },
      });

      timeline
        .from('[data-hero-eyebrow]', {
          opacity: 0,
          y: 20,
          duration: 0.7,
        })
        .from(
          '[data-hero-title]',
          {
            opacity: 0,
            y: 45,
            duration: 1,
          },
          '-=0.3',
        )
        .from(
          '[data-hero-description]',
          {
            opacity: 0,
            y: 25,
            duration: 0.8,
          },
          '-=0.5',
        )
        .from(
          '[data-hero-actions]',
          {
            opacity: 0,
            y: 20,
            duration: 0.7,
          },
          '-=0.5',
        )
        .from(
          '[data-hero-artwork]',
          {
            opacity: 0,
            scale: 0.88,
            x: 55,
            duration: 1.4,
            ease: 'power3.out',
          },
          '-=1',
        )
        .from(
          '[data-hero-signature]',
          {
            opacity: 0,
            y: 15,
            duration: 0.7,
          },
          '-=0.5',
        );

      // 2. Luffy parallax
      gsap.to('[data-hero-artwork]', {
        y: -140,
        scale: 1.08,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      });

      // 3. Background sun movement
      gsap.to('.red-sun', {
        yPercent: -80,
        scale: 1.2,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      });

      // 4. Background glow movement
      gsap.to('.background-glow', {
        y: -180,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      });

      // 5. Hero content moves slightly upward
      gsap.to('.hero-content', {
        y: -100,
        opacity: 0.3,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      });
    }, section);
  }

  ngOnDestroy(): void {
    this.animationContext?.revert();
  }
}
