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
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { gsap } from 'gsap';
import { AuthService } from '../../../../core/services/auth.service';
import { AuthenticationContinuationService } from '../../../../core/services/authentication-continuation.service';
import { AuthActions } from '../../state/auth.actions';
import { selectAuthError, selectAuthOperation, selectAuthStatus } from '../../state/auth.selectors';

const passwordsMatch: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const password = control.get('password')?.value;
  const confirmation = control.get('confirmPassword')?.value;

  return confirmation && password !== confirmation ? { passwordMismatch: true } : null;
};

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register implements AfterViewInit, OnDestroy {
  @ViewChild('registerPage', { static: true })
  private registerPage!: ElementRef<HTMLElement>;

  readonly passwordVisible = signal(false);
  readonly confirmationVisible = signal(false);
  readonly formMessage = signal('');
  readonly formMessageType = signal<'error' | 'success'>('error');
  readonly registrationSucceeded = signal(false);
  readonly returnUrl = signal<string | null>(null);
  readonly duplicateUsername = signal(false);
  readonly duplicateEmail = signal(false);
  readonly authStatus = toSignal(inject(Store).select(selectAuthStatus), { initialValue: 'restoring' as const });
  readonly authOperation = toSignal(inject(Store).select(selectAuthOperation), { initialValue: 'restore' as const });
  private readonly authError = toSignal(inject(Store).select(selectAuthError), { initialValue: null });
  readonly isSubmitting = computed(() =>
    this.authStatus() === 'loading' && this.authOperation() === 'register',
  );

  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly continuation = inject(AuthenticationContinuationService);
  private readonly store = inject(Store);
  private animationContext?: gsap.Context;
  private motionQuery?: gsap.MatchMedia;

  readonly form = this.formBuilder.nonNullable.group(
    {
      username: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/^[a-zA-Z0-9_]+$/)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  constructor() {
    this.returnUrl.set(this.route.snapshot.queryParamMap.get('returnUrl'));
  }

  private readonly authResultEffect = effect(() => {
    if (this.authOperation() !== 'register') return;

    if (this.authStatus() === 'authenticated') {
      this.registrationSucceeded.set(true);
      this.formMessageType.set('success');
      this.formMessage.set('Account created. Opening your NAKAMA space…');
      this.authService.clearAuthFeedback();
      this.continuation.continue(this.returnUrl(), 'customer');
      return;
    }

    const error = this.authError();
    if (this.authStatus() !== 'error' || !error) return;

    if (error.code === 'registration-conflict') {
      if (error.field === 'username') this.duplicateUsername.set(true);
      if (error.field === 'email') this.duplicateEmail.set(true);
      return;
    }

    this.formMessageType.set('error');
    this.formMessage.set(
      error.code === 'server-unavailable'
        ? 'The registration server is unavailable. Start the local server and try again.'
        : 'Registration could not be completed. Please try again.',
    );
  });

  ngAfterViewInit(): void {
    const page = this.registerPage.nativeElement;
    this.animationContext = gsap.context(() => {
      this.motionQuery = gsap.matchMedia();
      this.motionQuery.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({ defaults: { ease: 'power2.out' } })
          .fromTo('[data-register-art]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.75 })
          .fromTo(
            '[data-register-story-copy]',
            { autoAlpha: 0, y: 12 },
            { autoAlpha: 1, y: 0, duration: 0.45 },
            '-=0.35',
          )
          .fromTo(
            '[data-register-form]',
            { autoAlpha: 0, y: 14 },
            { autoAlpha: 1, y: 0, duration: 0.5 },
            '-=0.38',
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

  toggleConfirmationVisibility(): void {
    this.confirmationVisible.update((visible) => !visible);
  }

  hasPasswordMismatch(): boolean {
    return (
      this.form.hasError('passwordMismatch') &&
      this.form.controls.confirmPassword.touched &&
      this.form.controls.confirmPassword.value.length > 0
    );
  }

  submit(): void {
    this.formMessage.set('');
    this.duplicateUsername.set(false);
    this.duplicateEmail.set(false);

    if (this.isSubmitting() || this.registrationSucceeded()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.store.dispatch(AuthActions.registrationRequested({
      username: this.form.controls.username.value,
      email: this.form.controls.email.value,
      password: this.form.controls.password.value,
    }));
  }

  continueWithGoogle(): void {
    this.formMessage.set('Google sign-up is not connected yet. No account was created.');
  }

  clearFormState(): void {
    this.form.reset();
    this.formMessage.set('');
    this.duplicateUsername.set(false);
    this.duplicateEmail.set(false);
    this.authService.clearAuthFeedback();
  }

  clearDuplicate(field: 'username' | 'email'): void {
    if (field === 'username') this.duplicateUsername.set(false);
    if (field === 'email') this.duplicateEmail.set(false);
  }

}
