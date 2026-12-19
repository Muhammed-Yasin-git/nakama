
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  ViewChild,
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { CinematicIntroService } from '../../../../core/services/cinematic-intro.service';
import { LenisControllerService } from '../../../../core/services/lenis-controller.service';

@Component({
  selector: 'app-hero',
  imports: [],
  templateUrl: './hero.html',
  styleUrl: './hero.css',
})
export class Hero implements AfterViewInit, OnDestroy {

  @ViewChild('heroSection', { static: true })
  heroSection!: ElementRef<HTMLElement>;

  private readonly cinematicIntro = inject(CinematicIntroService);
  private readonly lenisController = inject(LenisControllerService);
  private readonly destroyRef = inject(DestroyRef);

  private animationContext?: gsap.Context;

  ngAfterViewInit(): void {
    gsap.registerPlugin(ScrollTrigger);

    this.cinematicIntro.completed$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.playEntrance());
  }

  ngOnDestroy(): void {
    this.animationContext?.revert();
  }

  // ========================================
  // LENIS SECTION NAVIGATION
  // ========================================

  scrollToSection(event: MouseEvent, sectionId: string): void {
    event.preventDefault();

    const target = document.getElementById(sectionId);

    if (!target) {
      console.warn(`Section not found: ${sectionId}`);
      return;
    }

    // Update the URL without native browser scrolling.
    history.replaceState(null, '', `#${sectionId}`);

    // Use the existing global Lenis instance.
    this.lenisController.scrollTo(target, {
      duration: 1.5,
      easing: (t: number) =>
        Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      offset: -85,
      force: true,
    });
  }

  // ========================================
  // HERO GSAP ANIMATIONS
  // ========================================

  private playEntrance(): void {
    const section = this.heroSection.nativeElement;

    this.animationContext?.revert();

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    this.animationContext = gsap.context(() => {

      if (reducedMotion) {
        gsap.set(
          [
            '[data-hero-eyebrow]',
            '[data-hero-title]',
            '[data-hero-actions]',
            '[data-hero-signature]',
            '[data-hero-visual]',
            '[data-hero-scroll]',
          ],
          {
            clearProps: 'all',
          },
        );

        return;
      }

      // Initial states
      gsap.set('[data-hero-eyebrow]', {
        autoAlpha: 0,
        y: 18,
      });

      gsap.set('[data-hero-title]', {
        autoAlpha: 0,
        y: 35,
      });

      gsap.set('[data-hero-actions]', {
        autoAlpha: 0,
        y: 20,
      });

      gsap.set('[data-hero-signature]', {
        autoAlpha: 0,
        y: 12,
      });

      gsap.set('[data-hero-visual]', {
        autoAlpha: 0,
        x: 45,
        scale: 0.94,
      });

      gsap.set('[data-hero-scroll]', {
        autoAlpha: 0,
      });

      // Hero entrance timeline
      const entrance = gsap.timeline({
        defaults: {
          ease: 'power3.out',
        },
      });

      entrance
        .to('[data-hero-eyebrow]', {
          autoAlpha: 1,
          y: 0,
          duration: 0.6,
        })

        .to(
          '[data-hero-title]',
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.85,
          },
          '-=0.3',
        )

        .from(
          '[data-hero-title] span',
          {
            clipPath: 'inset(0 0 100% 0)',
            duration: 0.8,
            ease: 'power4.out',
          },
          '-=0.55',
        )

        .to(
          '[data-hero-visual]',
          {
            autoAlpha: 1,
            x: 0,
            scale: 1,
            duration: 1.1,
            ease: 'power3.out',
          },
          '-=0.85',
        )

        .to(
          '[data-hero-actions]',
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.6,
          },
          '-=0.55',
        )

        .to(
          '[data-hero-signature]',
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.5,
          },
          '-=0.35',
        )

        .to(
          '[data-hero-scroll]',
          {
            autoAlpha: 1,
            duration: 0.5,
          },
          '-=0.2',
        );

      // Luffy floating animation
      gsap.to('[data-hero-artwork]', {
        y: -12,
        duration: 3.5,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
      });

      // Luffy scroll enlargement
      gsap.fromTo(
        '[data-hero-visual]',
        {
          scale: 1,
        },
        {
          scale: 1.08,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            scrub: 1.5,
            invalidateOnRefresh: true,
          },
        },
      );

      // Red sun parallax
      gsap.to('.red-sun', {
        yPercent: -65,
        scale: 1.18,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 1.2,
        },
      });

      // Background glow
      gsap.to('.background-glow', {
        y: -120,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 1.3,
        },
      });

      // Hero content parallax
      gsap.to('.hero-content', {
        y: -65,
        autoAlpha: 0.25,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      });

      ScrollTrigger.refresh();

    }, section);
  }
}
