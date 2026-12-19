
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';

import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { gsap } from 'gsap';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { CinematicIntroService } from '../../../core/services/cinematic-intro.service';
import { LenisControllerService } from '../../../core/services/lenis-controller.service';

import { Store } from '@ngrx/store';

import { selectCartItemCount } from '../../../features/cart/state/cart.selectors';
import { selectWishlistCount } from '../../../features/wishlist/state/wishlist.selectors';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar implements AfterViewInit, OnDestroy {
  @ViewChild('navbar', { static: true })
  private navbar!: ElementRef<HTMLElement>;

  @ViewChild('mobileNavigation', { static: true })
  private mobileNavigation!: ElementRef<HTMLElement>;

  // UI states
  readonly isMenuOpen = signal(false);
  readonly accountMenuOpen = signal(false);
  readonly logoutModalOpen = signal(false);

  // Services
  readonly authService = inject(AuthService);

  readonly cartCount = toSignal(
    inject(Store).select(selectCartItemCount),
    { initialValue: 0 },
  );

  readonly wishlistCount = toSignal(
    inject(Store).select(selectWishlistCount),
    { initialValue: 0 },
  );

  private readonly router = inject(Router);
  private readonly cinematicIntro = inject(CinematicIntroService);
  private readonly lenisController = inject(LenisControllerService);
  private readonly destroyRef = inject(DestroyRef);

  private entranceContext?: gsap.Context;
  private menuContext?: gsap.Context;
  private menuTimeline?: gsap.core.Timeline;

  private previousHtmlOverflow = '';
  private previousBodyOverflow = '';
  private scrollLocked = false;

  ngAfterViewInit(): void {
    this.createMenuTimeline();

    this.cinematicIntro.completed$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.playEntrance());
  }

  ngOnDestroy(): void {
    this.entranceContext?.revert();
    this.menuContext?.revert();
    this.restorePageScroll();
  }

  // =========================================
  // MOBILE NAVIGATION
  // =========================================

  toggleMenu(): void {
    if (this.isMenuOpen()) {
      this.closeMenu();
      return;
    }

    this.isMenuOpen.set(true);
    this.lockPageScroll();
    this.menuTimeline?.play(0);
  }

  closeMenu(): void {
    if (!this.isMenuOpen()) return;

    this.menuTimeline?.reverse();
  }

  @HostListener('window:resize')
  onResize(): void {
    if (window.innerWidth > 760) {
      this.closeMenu();
    }
  }

  // =========================================
  // KEYBOARD INTERACTIONS
  // =========================================

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.logoutModalOpen()) {
      this.cancelLogout();
      return;
    }

    this.closeMenu();
    this.accountMenuOpen.set(false);
  }

  // =========================================
  // ACCOUNT MENU
  // =========================================

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target;

    if (
      !(target instanceof Element) ||
      !target.closest('.profile-action, .account-menu')
    ) {
      this.accountMenuOpen.set(false);
    }
  }

  openProfile(event: Event): void {
    const trigger = event.currentTarget;

    if (!this.authService.isAuthenticated()) {
      this.authService.openAuthModal(
        trigger instanceof HTMLElement ? trigger : undefined,
      );
      return;
    }

    this.accountMenuOpen.update((open) => !open);
  }

  // =========================================
  // LOGOUT CONFIRMATION
  // =========================================

  logout(): void {
    this.accountMenuOpen.set(false);
    this.logoutModalOpen.set(true);
  }

  cancelLogout(): void {
    this.logoutModalOpen.set(false);
  }

  confirmLogout(): void {
    this.logoutModalOpen.set(false);

    this.authService.logout();

    void this.router.navigateByUrl('/');
  }

  // =========================================
  // NAVIGATION
  // =========================================

  navigateToCatalogueSearch(): void {
    this.closeMenu();
    void this.router.navigateByUrl('/products');
  }

  // =========================================
  // GSAP MOBILE MENU ANIMATION
  // =========================================

  private createMenuTimeline(): void {
    const header = this.navbar.nativeElement;
    const panel = this.mobileNavigation.nativeElement;

    const backdrop = header.querySelector<HTMLElement>(
      '.mobile-nav-backdrop',
    );

    const lines = Array.from(
      header.querySelectorAll<HTMLElement>('.menu-toggle span'),
    );

    const links = Array.from(
      header.querySelectorAll<HTMLElement>('.mobile-nav-link'),
    );

    const marks = Array.from(
      header.querySelectorAll<HTMLElement>('.mobile-nav-mark'),
    );

    const arrows = Array.from(
      header.querySelectorAll<HTMLElement>('.mobile-nav-arrow'),
    );

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    const duration = reducedMotion ? 0.01 : 0.3;

    this.menuContext = gsap.context(() => {
      this.menuTimeline = gsap.timeline({
        paused: true,
        onReverseComplete: () => this.finishMenuClose(),
      });

      if (backdrop) {
        this.menuTimeline.fromTo(
          backdrop,
          { autoAlpha: 0 },
          {
            autoAlpha: 1,
            duration: duration * 0.9,
            ease: 'power1.out',
          },
          0,
        );
      }

      this.menuTimeline.fromTo(
        panel,
        { autoAlpha: 0, y: -12 },
        {
          autoAlpha: 1,
          y: 0,
          duration,
          ease: 'power2.out',
        },
        0,
      );

      this.menuTimeline.fromTo(
        links,
        { autoAlpha: 0, y: 9 },
        {
          autoAlpha: 1,
          y: 0,
          duration: reducedMotion ? 0.01 : 0.24,
          stagger: reducedMotion ? 0 : 0.055,
          ease: 'power2.out',
        },
        reducedMotion ? 0 : 0.08,
      );

      this.menuTimeline.fromTo(
        marks,
        { autoAlpha: 0.45, x: -4 },
        {
          autoAlpha: 1,
          x: 0,
          duration: reducedMotion ? 0.01 : 0.2,
          stagger: reducedMotion ? 0 : 0.055,
          ease: 'power2.out',
        },
        reducedMotion ? 0 : 0.11,
      );

      this.menuTimeline.fromTo(
        arrows,
        { autoAlpha: 0.5, x: -3 },
        {
          autoAlpha: 1,
          x: 0,
          duration: reducedMotion ? 0.01 : 0.2,
          stagger: reducedMotion ? 0 : 0.055,
          ease: 'power2.out',
        },
        reducedMotion ? 0 : 0.12,
      );

      if (lines.length === 3) {
        this.menuTimeline
          .to(
            lines[0],
            {
              y: 7,
              rotation: 45,
              duration: reducedMotion ? 0.01 : 0.22,
              ease: 'power2.out',
            },
            0,
          )
          .to(
            lines[1],
            {
              scaleX: 0,
              autoAlpha: 0,
              duration: reducedMotion ? 0.01 : 0.12,
              ease: 'power1.out',
            },
            0,
          )
          .to(
            lines[2],
            {
              y: -7,
              rotation: -45,
              duration: reducedMotion ? 0.01 : 0.22,
              ease: 'power2.out',
            },
            0,
          );
      }
    }, header);
  }

  private finishMenuClose(): void {
    this.isMenuOpen.set(false);
    this.restorePageScroll();

    this.navbar.nativeElement
      .querySelector<HTMLButtonElement>('.menu-toggle')
      ?.focus({ preventScroll: true });
  }

  // =========================================
  // PAGE SCROLL CONTROL
  // =========================================

  private lockPageScroll(): void {
    if (this.scrollLocked) return;

    const html = document.documentElement;

    this.previousHtmlOverflow = html.style.overflow;
    this.previousBodyOverflow = document.body.style.overflow;

    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    this.lenisController.stop();

    this.scrollLocked = true;
  }

  private restorePageScroll(): void {
    if (!this.scrollLocked) return;

    document.documentElement.style.overflow =
      this.previousHtmlOverflow;

    document.body.style.overflow =
      this.previousBodyOverflow;

    this.lenisController.start();

    this.scrollLocked = false;
  }

  // =========================================
  // NAVBAR ENTRANCE ANIMATION
  // =========================================

  private playEntrance(): void {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const header = this.navbar.nativeElement;

    this.entranceContext = gsap.context(() => {
      gsap
        .timeline({
          defaults: { ease: 'power2.out' },
        })
        .from('.brand', {
          autoAlpha: 0,
          y: -9,
          duration: 0.38,
        })
        .from(
          '.desktop-nav .nav-link',
          {
            autoAlpha: 0,
            y: -6,
            duration: 0.3,
            stagger: 0.055,
          },
          '-=0.16',
        )
        .from(
          '.nav-actions',
          {
            autoAlpha: 0,
            x: 8,
            duration: 0.34,
          },
          '-=0.16',
        );
    }, header);
  }
}
