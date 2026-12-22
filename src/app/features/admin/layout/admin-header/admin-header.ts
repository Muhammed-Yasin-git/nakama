import { Component, computed, DestroyRef, ElementRef, inject, input, output, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { Actions, ofType } from '@ngrx/effects';
import { filter } from 'rxjs';
import { AuthActions } from '../../../auth/state/auth.actions';
import { selectCurrentUser } from '../../../auth/state/auth.selectors';
import { AdminThemePreference, AdminThemeService } from '../../services/admin-theme.service';
import { AdminBreadcrumbsService, type AdminBreadcrumb } from '../../shared/services/admin-breadcrumbs.service';

/** Compact workspace header reads the real safe Auth NgRx user projection. */
@Component({
  selector: 'app-admin-header',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './admin-header.html',
  styleUrl: './admin-header.css',
})
export class AdminHeader {
  private readonly router = inject(Router);
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly breadcrumbBuilder = inject(AdminBreadcrumbsService);
  readonly theme = inject(AdminThemeService);
  readonly toggleSidebar = output<void>();
  readonly sidebarExpanded = input(true);
  readonly profileMenuOpen = signal(false);
  readonly breadcrumbs = signal<AdminBreadcrumb[]>([]);
  readonly pageTitle = computed(() => this.breadcrumbs().at(-1)?.label ?? 'Dashboard');
  readonly currentUser = this.store.selectSignal(selectCurrentUser);
  readonly initials = computed(() => {
    const username = this.currentUser()?.username?.trim() ?? '';
    return username.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || 'NA';
  });
  readonly displayName = computed(() => this.currentUser()?.username ?? 'Administrator');
  @ViewChild('sidebarToggle') private sidebarToggle?: ElementRef<HTMLButtonElement>;

  constructor() {
    this.updateBreadcrumbs();
    this.actions$.pipe(ofType(AuthActions.logoutSucceeded), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => { void this.router.navigateByUrl('/'); });
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateBreadcrumbs());
  }

  selectTheme(preference: AdminThemePreference): void { this.theme.setPreference(preference); }
  toggleProfileMenu(): void { this.profileMenuOpen.update((open) => !open); }
  closeProfileMenu(): void { this.profileMenuOpen.set(false); }
  focusToggle(): void { this.sidebarToggle?.nativeElement.focus(); }

  onHeaderKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') this.closeProfileMenu();
  }

  logout(): void {
    this.closeProfileMenu();
    this.store.dispatch(AuthActions.logoutRequested());
  }

  private updateBreadcrumbs(): void {
    this.breadcrumbs.set(this.breadcrumbBuilder.build(this.router.routerState.snapshot.root));
  }
}
