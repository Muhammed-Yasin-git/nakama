
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  effect,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { gsap } from 'gsap';

import { LenisControllerService } from '../../../../core/services/lenis-controller.service';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-auth-modal',
  templateUrl: './auth-modal.html',
  styleUrl: './auth-modal.css',
})
export class AuthModal implements AfterViewInit, OnDestroy {
  @ViewChild('backdrop')
  private backdrop?: ElementRef<HTMLElement>;

  @ViewChild('dialog')
  private dialog?: ElementRef<HTMLElement>;

  @ViewChild('signInAction')
  private signInAction?: ElementRef<HTMLButtonElement>;

  protected readonly authService = inject(AuthService);

  private readonly router = inject(Router);
  private readonly lenisController = inject(LenisControllerService);

  private previousHtmlOverflow = '';
  private previousBodyOverflow = '';
  private scrollLocked = false;
  private animationContext?: gsap.Context;
  private closeAnimation?: gsap.core.Timeline;
  private destroyed = false;

  private readonly modalStateEffect = effect(() => {
    if (this.authService.authModalOpen()) {
      this.activateModal();
    } else {
      this.deactivateModal();
    }
  });

  ngAfterViewInit(): void {
    this.animationContext = gsap.context(() => {}, this.backdrop?.nativeElement);

    if (this.authService.authModalOpen()) {
      this.animateOpen();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.closeAnimation?.kill();
    this.animationContext?.revert();

    if (this.scrollLocked) {
      this.deactivateModal();
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.dismiss();
    }
  }

  navigateTo(path: '/login' | '/register'): void {
    const dialog = this.dialog?.nativeElement;
    const backdrop = this.backdrop?.nativeElement;

    const finishNavigation = () => {
      this.authService.clearAuthFeedback();
      this.authService.closeAuthModal(false, true);

      // Preserve the page where authentication was initiated.
      void this.router.navigate([path], {
        queryParams: {
          returnUrl: this.router.url,
        },
      });
    };

    if (this.prefersReducedMotion() || !dialog || !backdrop) {
      finishNavigation();
      return;
    }

    this.closeAnimation?.kill();

    this.animationContext?.add(() => {
      this.closeAnimation = gsap.timeline({
        onComplete: finishNavigation,
      });

      this.closeAnimation
        .to(
          dialog,
          {
            autoAlpha: 0,
            y: 9,
            duration: 0.2,
            ease: 'power2.in',
          },
          0,
        )
        .to(
          backdrop,
          {
            autoAlpha: 0,
            duration: 0.22,
            ease: 'power1.in',
          },
          0,
        );
    });
  }

  dismiss(): void {
    if (!this.authService.authModalOpen()) return;

    const dialog = this.dialog?.nativeElement;
    const backdrop = this.backdrop?.nativeElement;

    if (this.prefersReducedMotion() || !dialog || !backdrop) {
      this.authService.closeAuthModal();
      return;
    }

    this.closeAnimation?.kill();

    this.animationContext?.add(() => {
      this.closeAnimation = gsap.timeline({
        onComplete: () => {
          if (!this.destroyed) {
            this.authService.closeAuthModal();
          }
        },
      });

      this.closeAnimation
        .to(
          dialog,
          {
            autoAlpha: 0,
            y: 9,
            duration: 0.2,
            ease: 'power2.in',
          },
          0,
        )
        .to(
          backdrop,
          {
            autoAlpha: 0,
            duration: 0.22,
            ease: 'power1.in',
          },
          0,
        );
    });
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (!this.authService.authModalOpen()) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.dismiss();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = this.dialog?.nativeElement.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );

    if (!focusable?.length) return;

    const first = focusable.item(0);
    const last = focusable.item(focusable.length - 1);

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private activateModal(): void {
    if (!this.scrollLocked) {
      this.previousHtmlOverflow = document.documentElement.style.overflow;
      this.previousBodyOverflow = document.body.style.overflow;

      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';

      this.lenisController.stop();
      this.scrollLocked = true;
    }

    queueMicrotask(() => {
      this.signInAction?.nativeElement.focus({ preventScroll: true });

      requestAnimationFrame(() => this.animateOpen());
    });
  }

  private deactivateModal(): void {
    if (this.scrollLocked) {
      document.documentElement.style.overflow = this.previousHtmlOverflow;
      document.body.style.overflow = this.previousBodyOverflow;

      this.lenisController.start();
      this.scrollLocked = false;
    }
  }

  private animateOpen(): void {
    const backdrop = this.backdrop?.nativeElement;
    const dialog = this.dialog?.nativeElement;

    if (!backdrop || !dialog || this.prefersReducedMotion()) return;

    this.closeAnimation?.kill();

    const artwork = dialog.querySelector<HTMLElement>('.auth-modal-artwork');

    const content = dialog.querySelectorAll<HTMLElement>(
      '[data-auth-modal-content]',
    );

    this.animationContext?.add(() => {
      gsap.set(backdrop, { autoAlpha: 0 });
      gsap.set(dialog, { autoAlpha: 0, y: 12 });

      if (artwork) {
        gsap.set(artwork, { autoAlpha: 0 });
      }

      if (content.length) {
        gsap.set(content, { autoAlpha: 0, y: 8 });
      }

      this.closeAnimation = gsap.timeline();

      this.closeAnimation
        .to(
          backdrop,
          {
            autoAlpha: 1,
            duration: 0.24,
            ease: 'power1.out',
          },
          0,
        )
        .to(
          dialog,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.34,
            ease: 'power2.out',
          },
          0.02,
        );

      if (artwork) {
        this.closeAnimation.to(
          artwork,
          {
            autoAlpha: 1,
            duration: 0.34,
            ease: 'power1.out',
          },
          0.1,
        );
      }

      if (content.length) {
        this.closeAnimation.to(
          content,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.26,
            stagger: 0.045,
            ease: 'power2.out',
          },
          0.12,
        );
      }
    });
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }
}
