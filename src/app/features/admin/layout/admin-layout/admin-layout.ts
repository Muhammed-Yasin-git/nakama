import { DOCUMENT } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, inject, OnDestroy, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { LenisControllerService } from '../../../../core/services/lenis-controller.service';
import { AdminHeader } from '../admin-header/admin-header';
import { AdminSidebar } from '../admin-sidebar/admin-sidebar';
import { AdminThemeService } from '../../services/admin-theme.service';
import { gsap } from 'gsap';
import { AdminLenisService } from '../../services/admin-lenis.service';

const SIDEBAR_STORAGE_KEY = 'nakama-admin-sidebar-collapsed-v1';

/** Persistent admin-only shell; user-facing routes remain outside its layout tree. */
@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, AdminHeader, AdminSidebar],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
})
export class AdminLayout implements AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly lenis = inject(LenisControllerService);
  private readonly adminLenis = inject(AdminLenisService);
  private readonly destroyRef = inject(DestroyRef);
  readonly theme = inject(AdminThemeService);
  readonly sidebarCollapsed = signal(this.readSidebarPreference());
  readonly mobileDrawerOpen = signal(false);
  readonly isMobileViewport = signal(this.document.defaultView?.matchMedia('(max-width: 767px)').matches ?? false);
  @ViewChild('drawerPanel', { read: ElementRef }) private drawerPanel?: ElementRef<HTMLElement>;
  @ViewChild('adminShell', { static: true }) private adminShell!: ElementRef<HTMLElement>;
  @ViewChild('adminScrollWrapper', { static: true }) private adminScrollWrapper!: ElementRef<HTMLElement>;
  @ViewChild('adminScrollContent', { static: true }) private adminScrollContent!: ElementRef<HTMLElement>;
  @ViewChild('header') private header?: AdminHeader;
  private entranceContext?: gsap.Context;
  private previousBodyOverflow = '';
  private readonly viewportQuery = this.document.defaultView?.matchMedia('(max-width: 767px)');
  private readonly onViewportChange = (event: MediaQueryListEvent): void => {
    this.isMobileViewport.set(event.matches);
    if (!event.matches) this.closeMobileDrawer(false);
  };

  constructor() {
    // Keep the document-level customer instance idle while the nested admin instance owns scrolling.
    this.lenis.stop();
    this.viewportQuery?.addEventListener('change', this.onViewportChange);
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.mobileDrawerOpen()) this.closeMobileDrawer();
      });
    this.destroyRef.onDestroy(() => {
      this.viewportQuery?.removeEventListener('change', this.onViewportChange);
      this.restoreBodyScroll();
      this.adminLenis.destroy();
      this.lenis.start();
    });
  }

  ngAfterViewInit(): void {
    const reducedMotion = this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false;
    // Reduced-motion users retain the browser's native overflow scrolling as an accessibility fallback.
    if (!reducedMotion) {
      this.adminLenis.create(
        this.adminScrollWrapper.nativeElement,
        this.adminScrollContent.nativeElement,
      );
    }
    const shell = this.adminShell.nativeElement;
    if (reducedMotion) return;

    const sidebar = shell.querySelector<HTMLElement>('[data-admin-shell-sidebar]');
    const header = shell.querySelector<HTMLElement>('[data-admin-shell-header]');
    const sidebarItems = Array.from(shell.querySelectorAll<HTMLElement>('[data-admin-sidebar-item]'));
    const headerItems = Array.from(shell.querySelectorAll<HTMLElement>('[data-admin-header-item]'));
    const animateSidebar = !this.isMobileViewport() && sidebar !== null;

    // The mobile rail starts off-canvas by design; only reveal it after an explicit menu action.
    try {
      if (animateSidebar) sidebar?.classList.add('is-entering');
      this.entranceContext = gsap.context(() => {
        const timeline = gsap.timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => sidebar?.classList.remove('is-entering'),
        });
        if (animateSidebar && sidebar) {
          timeline.fromTo(sidebar, { autoAlpha: 0, x: -20 }, { autoAlpha: 1, x: 0, duration: 0.4 }, 0);
          timeline.fromTo(sidebarItems, { autoAlpha: 0, x: -8 }, { autoAlpha: 1, x: 0, duration: 0.3, stagger: 0.04, ease: 'power2.out' }, 0.1);
        }
        if (header) {
          timeline.fromTo(header, { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 0.35 }, 0);
          timeline.fromTo(headerItems, { autoAlpha: 0, y: -6 }, { autoAlpha: 1, y: 0, duration: 0.28, stagger: 0.045, ease: 'power2.out' }, 0.15);
        }
      }, shell);
    } catch {
      // A failed animation must leave all workspace controls in their normal visible state.
      shell.querySelectorAll<HTMLElement>('[data-admin-shell-sidebar], [data-admin-shell-header], [data-admin-sidebar-item], [data-admin-header-item]')
        .forEach((element) => element.removeAttribute('style'));
      sidebar?.classList.remove('is-entering');
    }
  }

  ngOnDestroy(): void {
    this.adminLenis.destroy();
    this.entranceContext?.revert();
    this.adminShell.nativeElement.querySelector('[data-admin-shell-sidebar]')?.classList.remove('is-entering');
    this.entranceContext = undefined;
  }

  toggleSidebar(): void {
    if (this.isMobileViewport()) {
      this.mobileDrawerOpen() ? this.closeMobileDrawer() : this.openMobileDrawer();
      return;
    }
    this.sidebarCollapsed.update((collapsed) => !collapsed);
    this.persistSidebarPreference();
  }

  openMobileDrawer(): void {
    this.adminLenis.stop();
    this.previousBodyOverflow = this.document.body.style.overflow;
    this.document.body.style.overflow = 'hidden';
    this.mobileDrawerOpen.set(true);
    requestAnimationFrame(() => this.drawerPanel?.nativeElement.querySelector<HTMLElement>('a,button:not(:disabled)')?.focus());
  }

  closeMobileDrawer(restoreFocus = true): void {
    if (!this.mobileDrawerOpen()) return;
    this.mobileDrawerOpen.set(false);
    this.restoreBodyScroll();
    this.adminLenis.start();
    if (restoreFocus) requestAnimationFrame(() => this.header?.focusToggle());
  }

  onDrawerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeMobileDrawer();
      return;
    }
    if (event.key !== 'Tab' || !this.drawerPanel) return;
    const focusable = Array.from(this.drawerPanel.nativeElement.querySelectorAll<HTMLElement>(
      'a[href],button:not(:disabled),[tabindex]:not([tabindex="-1"])',
    ));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && this.document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && this.document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /** Route sidebar sign-out through the existing Auth NgRx logout effect. */
  logout(): void { this.header?.logout(); }

  private readSidebarPreference(): boolean {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'collapsed';
    } catch {
      return false;
    }
  }

  private persistSidebarPreference(): void {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, this.sidebarCollapsed() ? 'collapsed' : 'expanded');
    } catch {
      // Collapsing remains available for this session when storage is blocked.
    }
  }

  private restoreBodyScroll(): void {
    this.document.body.style.overflow = this.previousBodyOverflow;
  }
}
