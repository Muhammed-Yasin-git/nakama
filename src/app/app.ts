
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';

import {
  NavigationEnd,
  PRIMARY_OUTLET,
  Router,
  RouterOutlet,
} from '@angular/router';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, take } from 'rxjs';

import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { CinematicIntroService } from './core/services/cinematic-intro.service';
import { LenisControllerService } from './core/services/lenis-controller.service';
import { AuthService } from './core/services/auth.service';

import { AuthModal } from './features/auth/components/auth-modal/auth-modal';
import { ToastContainer } from './shared/notifications/toast-container';

@Component({
  imports: [RouterOutlet, AuthModal, ToastContainer],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('cinematicIntro', { static: true })
  private cinematicIntro!: ElementRef<HTMLElement>;

  protected readonly title = signal('nakama');
  protected readonly introVisible = signal(false);

  private lenis?: Lenis;
  private introContext?: gsap.Context;
  private introCompleted = false;
  private initialRouteHandled = false;
  private scrollLocked = false;

  private previousHtmlOverflow = '';
  private previousBodyOverflow = '';
  private previousScrollbarGutter = '';

  private readonly cinematicIntroService = inject(CinematicIntroService);
  private readonly lenisController = inject(LenisControllerService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly authModalOpen = this.authService.authModalOpen;

  private updateLenis = (time: number): void => {
    this.lenis?.raf(time * 1000);
  };

  ngOnInit(): void {
    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd =>
            event instanceof NavigationEnd,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        // Reset scroll position after successful route navigation.
        this.scrollToTop();

        // Preserve existing authentication intent handling.
        if (
          this.authService.isAuthenticated() ||
          !this.authService.pendingAuthIntent()
        ) {
          return;
        }

        const segments =
          this.router.parseUrl(event.urlAfterRedirects)
            .root.children[PRIMARY_OUTLET]?.segments ?? [];

        const firstSegment = segments[0]?.path;

        if (firstSegment !== 'login' && firstSegment !== 'register') {
          this.authService.clearPendingAuthIntent();
        }
      });
  }

  ngAfterViewInit(): void {
    gsap.registerPlugin(ScrollTrigger);

    this.lenis = new Lenis({
      autoRaf: false,
      smoothWheel: true,
      lerp: 0.1,
    });

    this.lenisController.setInstance(this.lenis);

    this.lenis.on('scroll', ScrollTrigger.update);

    gsap.ticker.add(this.updateLenis);
    gsap.ticker.lagSmoothing(0);

    if (this.router.navigated) {
      this.handleInitialRoute(this.router.url);
    } else {
      this.router.events
        .pipe(
          filter(
            (event): event is NavigationEnd =>
              event instanceof NavigationEnd,
          ),
          take(1),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe((event) =>
          this.handleInitialRoute(event.urlAfterRedirects),
        );
    }
  }

  ngOnDestroy(): void {
    this.introContext?.revert();

    this.restorePageScroll();

    gsap.ticker.remove(this.updateLenis);

    this.lenis?.off('scroll', ScrollTrigger.update);

    if (this.lenis) {
      this.lenisController.clearInstance(this.lenis);
      this.lenis.destroy();
    }
  }

  /**
   * Reset Lenis and browser scroll position after route navigation.
   */
  private scrollToTop(): void {
    requestAnimationFrame(() => {
      this.lenis?.scrollTo(0, {
        immediate: true,
      });

      ScrollTrigger.refresh();
    });
  }

  private playCinematicIntro(): void {
    const curtain = this.cinematicIntro.nativeElement;

    const wordmark =
      curtain.querySelector<HTMLElement>('.cinematic-wordmark');

    if (!wordmark) {
      this.completeCinematicIntro();
      return;
    }

    this.lockPageScroll();

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    this.introContext = gsap.context(() => {
      const timeline = gsap.timeline({
        onComplete: () => this.completeCinematicIntro(),
      });

      if (reducedMotion) {
        timeline
          .set(wordmark, { autoAlpha: 1 })
          .to(
            curtain,
            {
              autoAlpha: 0,
              duration: 0.25,
              ease: 'power1.out',
            },
            0.28,
          );

        return;
      }

      gsap.set(wordmark, {
        autoAlpha: 0,
        scale: 0.94,
        y: 14,
      });

      timeline
        .to(
          wordmark,
          {
            autoAlpha: 1,
            scale: 1,
            y: 0,
            duration: 0.62,
            ease: 'power2.out',
          },
          0.12,
        )
        .to(
          wordmark,
          {
            autoAlpha: 0,
            scale: 12,
            duration: 1.3,
            ease: 'power4.in',
          },
          1.2,
        )
        .to(
          curtain,
          {
            autoAlpha: 0,
            duration: 0.4,
            ease: 'power2.inOut',
          },
          2.1,
        );
    }, curtain);
  }

  private completeCinematicIntro(): void {
    if (this.introCompleted) return;

    this.introCompleted = true;
    this.introVisible.set(false);

    this.restorePageScroll();

    this.cinematicIntroService.complete();

    ScrollTrigger.refresh();
  }

  private handleInitialRoute(url: string): void {
    if (this.initialRouteHandled) return;

    this.initialRouteHandled = true;

    const primarySegments =
      this.router.parseUrl(url).root.children[PRIMARY_OUTLET]?.segments ?? [];

    if (
      primarySegments.length === 0 &&
      this.cinematicIntroService.startInitialIntro()
    ) {
      this.introVisible.set(true);
      this.playCinematicIntro();
      return;
    }

    // Prevent the initial cinematic intro from replaying
    // when navigating back to the homepage.
    this.cinematicIntroService.complete();
  }

  private lockPageScroll(): void {
    const html = document.documentElement;
    const body = document.body;

    this.previousHtmlOverflow = html.style.overflow;
    this.previousBodyOverflow = body.style.overflow;
    this.previousScrollbarGutter = html.style.scrollbarGutter;

    html.style.overflow = 'hidden';
    html.style.scrollbarGutter = 'stable';
    body.style.overflow = 'hidden';

    this.scrollLocked = true;

    this.lenis?.stop();
  }

  private restorePageScroll(): void {
    if (!this.scrollLocked) return;

    const html = document.documentElement;

    html.style.overflow = this.previousHtmlOverflow;
    html.style.scrollbarGutter = this.previousScrollbarGutter;

    document.body.style.overflow = this.previousBodyOverflow;

    this.scrollLocked = false;

    this.lenis?.start();
  }
}
