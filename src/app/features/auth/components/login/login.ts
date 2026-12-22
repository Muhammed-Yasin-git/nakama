import {
  AfterViewInit,
  computed,
  Component,
  ElementRef,
  effect,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { gsap } from 'gsap';
import { AuthService } from '../../../../core/services/auth.service';
import { AuthenticationContinuationService } from '../../../../core/services/authentication-continuation.service';
import { AuthActions } from '../../state/auth.actions';
import { selectAuthError, selectAuthOperation, selectAuthStatus } from '../../state/auth.selectors';
import type { AuthError } from '../../state/auth.state';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements AfterViewInit, OnDestroy {
  @ViewChild('loginPage', { static: true })
  private loginPage!: ElementRef<HTMLElement>;

  readonly passwordVisible = signal(false);
  readonly returnUrl = signal<string | null>(null);
  readonly formMessage = signal('');
  readonly authStatus = toSignal(inject(Store).select(selectAuthStatus), { initialValue: 'restoring' as const });
  readonly authOperation = toSignal(inject(Store).select(selectAuthOperation), { initialValue: 'restore' as const });
  private readonly authError = toSignal(inject(Store).select(selectAuthError), { initialValue: null });
  readonly isSubmitting = computed(() =>
    this.authStatus() === 'loading' && this.authOperation() === 'login',
  );

  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);
  private readonly continuation = inject(AuthenticationContinuationService);
  private animationContext?: gsap.Context;
  private motionQuery?: gsap.MatchMedia;

  readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  private readonly authResultEffect = effect(() => {
    if (this.authOperation() !== 'login') return;
    if (this.authStatus() === 'authenticated') {
      this.authService.clearAuthFeedback();
      this.continuation.continue(this.returnUrl(), this.authService.currentUser()?.role ?? 'customer');
      return;
    }
    const error = this.authError();
    if (this.authStatus() === 'error' && error) this.formMessage.set(loginErrorMessage(error));
  });

  constructor() {
    this.returnUrl.set(this.route.snapshot.queryParamMap.get('returnUrl'));
  }

  ngAfterViewInit(): void {
    const page = this.loginPage.nativeElement;
    this.animationContext = gsap.context(() => {
      this.motionQuery = gsap.matchMedia();
      this.motionQuery.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({ defaults: { ease: 'power2.out' } })
          .fromTo(
            '[data-login-art]',
            { autoAlpha: 0 },
            { autoAlpha: 1, duration: 0.8 },
          )
          .fromTo(
            '[data-login-story-copy]',
            { autoAlpha: 0, y: 14 },
            { autoAlpha: 1, y: 0, duration: 0.55 },
            '-=0.38',
          )
          .fromTo(
            '[data-login-form]',
            { autoAlpha: 0, y: 18 },
            { autoAlpha: 1, y: 0, duration: 0.58 },
            '-=0.56',
          )
          .fromTo(
            '[data-login-form-item]',
            { autoAlpha: 0, y: 8 },
            { autoAlpha: 1, y: 0, duration: 0.32, stagger: 0.045 },
            '-=0.32',
          );
      });
    }, page);
  }

  ngOnDestroy(): void {
    this.motionQuery?.revert();
    this.animationContext?.revert();
  }

  togglePasswordVisibility(): void {
    this.passwordVisible.update((visible) => !visible);
  }

  submit(): void {
    this.formMessage.set('');
    if (this.isSubmitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.store.dispatch(AuthActions.loginRequested({
      email: this.form.controls.email.value,
      password: this.form.controls.password.value,
    }));
  }

  showUnavailableMessage(action: 'password recovery' | 'Google sign in'): void {
    this.formMessage.set(`${action} is not available yet. No account was changed.`);
  }

  clearFormState(): void {
    this.form.reset();
    this.formMessage.set('');
    this.authService.clearAuthFeedback();
  }

}

function loginErrorMessage(error: AuthError): string {
  switch (error.code) {
    case 'invalid-credentials': return 'Email or password is incorrect.';
    case 'server-unavailable': return 'The sign-in server is unavailable. Start the local server and try again.';
    case 'registration-conflict': return 'This account detail is already registered.';
    case 'request-failed': return 'Sign in could not be completed. Please try again.';
  }
}
