import { HttpClient } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, OnDestroy, PLATFORM_ID, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { catchError, defer, from, map, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import type { AuthenticatedUser, User, UserRole } from '../interfaces/user.interface';
import type { AuthModalIntent } from '../interfaces/auth-modal-intent.interface';
import { AuthActions } from '../../features/auth/state/auth.actions';
import { selectCurrentUser, selectIsAuthenticated } from '../../features/auth/state/auth.selectors';

const PBKDF2_ITERATIONS = 120_000;
const SESSION_STORAGE_KEY = 'nakama-auth-session-v1';
const TAB_SCOPE_KEY = 'nakama-auth-tab-scope-v1';
const TAB_CHANNEL_NAME = 'nakama-auth-tab-scope-v1';

export class RegistrationConflictError extends Error {
  constructor(readonly field: 'username' | 'email') {
    super(`The ${field} is already registered.`);
    this.name = 'RegistrationConflictError';
  }
}

export class InvalidCredentialsError extends Error {
  constructor() {
    super('Email or password is incorrect.');
    this.name = 'InvalidCredentialsError';
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly store = inject(Store);
  private modalReturnFocus: HTMLElement | null = null;
  private tabChannel: BroadcastChannel | null = null;
  private tabScopeId: string | null = null;

  readonly currentUser = this.store.selectSignal(selectCurrentUser);
  readonly isAuthenticated = this.store.selectSignal(selectIsAuthenticated);
  readonly authModalOpen = signal(false);
  readonly pendingAuthIntent = signal<AuthModalIntent | null>(null);

  ngOnDestroy(): void {
    this.tabChannel?.close();
  }

  register(username: string, email: string, password: string): Observable<AuthenticatedUser> {
    const normalizedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    return this.http.get<User[]>(`${API_BASE_URL}/users`).pipe(
      switchMap((users) => {
        const usernameExists = users.some(
          (user) => user.username.trim().toLowerCase() === normalizedUsername.toLowerCase(),
        );
        if (usernameExists) {
          return throwError(() => new RegistrationConflictError('username'));
        }

        const emailExists = users.some(
          (user) => user.email.trim().toLowerCase() === normalizedEmail,
        );
        if (emailExists) {
          return throwError(() => new RegistrationConflictError('email'));
        }

        return from(this.hashPassword(password)).pipe(
          switchMap((passwordHash) => {
            const user: User = {
              id: globalThis.crypto.randomUUID(),
              username: normalizedUsername,
              email: normalizedEmail,
              passwordHash,
              createdAt: new Date().toISOString(),
              profilePhoto: null,
              addresses: [],
              role: 'customer',
            };

            return this.http
              .post<User>(`${API_BASE_URL}/users`, user)
              .pipe(map((createdUser) => this.establishSession(createdUser)));
          }),
        );
      }),
    );
  }

  login(email: string, password: string): Observable<AuthenticatedUser> {
    const normalizedEmail = email.trim().toLowerCase();

    return this.http.get<User[]>(`${API_BASE_URL}/users`).pipe(
      switchMap((users) => {
        const user = users.find((candidate) => candidate.email.trim().toLowerCase() === normalizedEmail);
        if (!user) {
          return throwError(() => new InvalidCredentialsError());
        }

        return from(this.verifyPassword(password, user.passwordHash)).pipe(
          switchMap((valid) =>
            valid
              ? of(this.toAuthenticatedUser(user))
              : throwError(() => new InvalidCredentialsError()),
          ),
          tap((authenticatedUser) => this.storeSession(authenticatedUser)),
        );
      }),
    );
  }

  logout(): void {
    this.store.dispatch(AuthActions.logoutRequested());
  }

  clearAuthFeedback(): void {
    this.store.dispatch(AuthActions.authFeedbackCleared());
  }

  clearSession(): void {
    this.pendingAuthIntent.set(null);
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Keep in-memory logout effective even when browser storage is unavailable.
    }
  }

  openAuthModal(trigger?: HTMLElement, intent: AuthModalIntent | null = null): void {
    if (this.isAuthenticated() || this.authModalOpen()) return;

    this.clearAuthFeedback();
    if (isPlatformBrowser(this.platformId)) {
      const activeElement = document.activeElement;
      this.modalReturnFocus =
        trigger ?? (activeElement instanceof HTMLElement ? activeElement : null);
    }
    this.pendingAuthIntent.set(intent);
    this.authModalOpen.set(true);
  }

  closeAuthModal(restoreFocus = true, preserveIntent = false): void {
    this.authModalOpen.set(false);
    if (!preserveIntent) this.pendingAuthIntent.set(null);
    const trigger = this.modalReturnFocus;
    this.modalReturnFocus = null;
    if (restoreFocus && trigger?.isConnected) {
      queueMicrotask(() => trigger.focus({ preventScroll: true }));
    }
  }

  clearPendingAuthIntent(): void {
    this.pendingAuthIntent.set(null);
  }

  private establishSession(user: User): AuthenticatedUser {
    const authenticatedUser = this.toAuthenticatedUser(user);
    this.storeSession(authenticatedUser);
    return authenticatedUser;
  }

  private storeSession(user: AuthenticatedUser): void {
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // The session remains available in memory for the current application run.
    }
  }

  /** Revalidates the stored demo identity against JSON Server before restoring its role. */
  restoreSession(): Observable<AuthenticatedUser | null> {
    if (!isPlatformBrowser(this.platformId)) return of(null);
    // Restoration waits for the brief opener-tab collision handshake before reading copied sessionStorage.
    return defer(() => from(this.claimTabSession())).pipe(switchMap(() => {
      try {
        const stored: unknown = JSON.parse(window.sessionStorage.getItem(SESSION_STORAGE_KEY) ?? 'null');
        if (!isSessionIdentity(stored)) return of(null);
        return this.http.get<User>(`${API_BASE_URL}/users/${encodeURIComponent(stored.id)}`).pipe(
          map((user) => user.id === stored.id ? this.toAuthenticatedUser(user) : null),
          // A failed lookup cannot validate administrator status, so fail closed.
          catchError(() => of(null)),
          tap((user) => { if (user) this.storeSession(user); else this.clearSession(); }),
        );
      } catch {
        this.clearSession();
        return of(null);
      }
    }));
  }

  /**
   * Browsers copy sessionStorage when a tab is opened with an opener. The channel
   * handshake detects a live tab with that copied ID and drops only the new tab's
   * copied auth record, so its next login is independent. Normal refreshes retain it.
   */
  private async claimTabSession(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const copiedScope = window.sessionStorage.getItem(TAB_SCOPE_KEY);
      this.tabScopeId = copiedScope || globalThis.crypto.randomUUID();
      window.sessionStorage.setItem(TAB_SCOPE_KEY, this.tabScopeId);
      if (typeof BroadcastChannel === 'undefined') return;
      this.tabChannel ??= new BroadcastChannel(TAB_CHANNEL_NAME);
      this.tabChannel.onmessage = (event: MessageEvent<unknown>) => {
        const message = event.data as { kind?: unknown; scopeId?: unknown; nonce?: unknown };
        if (message.kind === 'probe' && message.scopeId === this.tabScopeId && typeof message.nonce === 'string') {
          this.tabChannel?.postMessage({ kind: 'present', nonce: message.nonce });
        }
      };
      if (!window.opener || !copiedScope) return;
      const channel = this.tabChannel;
      if (!channel) return;

      const nonce = globalThis.crypto.randomUUID();
      const collision = await new Promise<boolean>((resolve) => {
        const timeout = window.setTimeout(() => resolve(false), 90);
        const previousHandler = channel.onmessage;
        channel.onmessage = (event: MessageEvent<unknown>) => {
          const message = event.data as { kind?: unknown; scopeId?: unknown; nonce?: unknown };
          if (message.kind === 'probe' && message.scopeId === this.tabScopeId && typeof message.nonce === 'string') {
            this.tabChannel?.postMessage({ kind: 'present', nonce: message.nonce });
          } else if (message.kind === 'present' && message.nonce === nonce) {
            window.clearTimeout(timeout);
            resolve(true);
          } else previousHandler?.call(channel, event);
        };
        channel.postMessage({ kind: 'probe', scopeId: copiedScope, nonce });
      });

      if (collision) {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
        this.tabScopeId = globalThis.crypto.randomUUID();
        window.sessionStorage.setItem(TAB_SCOPE_KEY, this.tabScopeId);
      }
    } catch {
      // If storage or BroadcastChannel is unavailable, auth remains in-memory; never fall back to shared localStorage.
    }
  }

  private toAuthenticatedUser(user: User): AuthenticatedUser {
    return { id: user.id, username: user.username, email: user.email, role: normalizeRole(user.role) };
  }

  private async hashPassword(password: string): Promise<string> {
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const key = await globalThis.crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const derivedBits = await globalThis.crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: salt.buffer as ArrayBuffer, iterations: PBKDF2_ITERATIONS },
      key,
      256,
    );

    return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(derivedBits))}`;
  }

  private async verifyPassword(password: string, encodedHash: string): Promise<boolean> {
    const [algorithm, iterationCount, saltText, hashText, extra] = encodedHash.split('$');
    if (
      algorithm !== 'pbkdf2-sha256' ||
      Number(iterationCount) !== PBKDF2_ITERATIONS ||
      !saltText ||
      !hashText ||
      extra !== undefined
    ) {
      return false;
    }

    try {
      const salt = fromBase64(saltText);
      const expectedHash = fromBase64(hashText);
      const key = await globalThis.crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(password),
        'PBKDF2',
        false,
        ['deriveBits'],
      );
      const derivedBits = await globalThis.crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: salt.buffer as ArrayBuffer, iterations: PBKDF2_ITERATIONS },
        key,
        expectedHash.length * 8,
      );
      return constantTimeEqual(new Uint8Array(derivedBits), expectedHash);
    } catch {
      return false;
    }
  }
}

/** Only the exact supported admin value grants demo administrator access. */
export function normalizeRole(role: unknown): UserRole {
  return role === 'admin' ? 'admin' : 'customer';
}

function isSessionIdentity(value: unknown): value is Omit<AuthenticatedUser, 'role'> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value && typeof value.id === 'string' &&
    'username' in value && typeof value.username === 'string' &&
    'email' in value && typeof value.email === 'string' &&
    !('passwordHash' in value)
  );
}

function toBase64(bytes: Uint8Array): string {
  return globalThis.btoa(String.fromCharCode(...bytes));
}

function fromBase64(value: string): Uint8Array {
  const binary = globalThis.atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function constantTimeEqual(first: Uint8Array, second: Uint8Array): boolean {
  if (first.length !== second.length) return false;
  let difference = 0;
  for (let index = 0; index < first.length; index += 1) {
    difference |= first[index] ^ second[index];
  }
  return difference === 0;
}
