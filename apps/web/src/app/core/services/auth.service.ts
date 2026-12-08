import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { AuthResponse, AuthUser, DemoAccountHint } from '@world-alert/shared';
import { AlertApiService } from './alert-api.service';

const TOKEN_KEY = 'wp-auth-token';
const USER_KEY = 'wp-auth-user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AlertApiService);
  private readonly router = inject(Router);

  readonly token = signal<string | null>(this.readStoredToken());
  readonly user = signal<AuthUser | null>(this.readStoredUser());
  readonly demoAccounts = signal<DemoAccountHint[]>([]);

  readonly isAuthenticated = computed(() => Boolean(this.token() && this.user()));
  readonly isAdmin = computed(() => this.user()?.role === 'admin');

  async loadDemoAccounts(): Promise<void> {
    if (this.demoAccounts().length > 0) return;
    try {
      const list = await firstValueFrom(this.api.getDemoAccounts());
      this.demoAccounts.set(list);
    } catch {
      // Non-fatal if offline; login form still allows typing credentials
    }
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const res = await firstValueFrom(this.api.login({ email, password }));
    this.persistSession(res.token, res.user);
    return res;
  }

  async verifySession(): Promise<boolean> {
    if (!this.token()) return false;
    try {
      const user = await firstValueFrom(this.api.getMe());
      this.user.set(user);
      this.writeStorage(USER_KEY, JSON.stringify(user));
      return true;
    } catch {
      this.clearSession();
      return false;
    }
  }

  async logout(redirectToLogin = true, revokeOnServer = true): Promise<void> {
    const activeToken = this.token();
    if (revokeOnServer && activeToken) {
      try {
        await firstValueFrom(this.api.logout());
      } catch {
        // Ignore network/401 errors if the session was already revoked or expired
      }
    }
    this.clearSession();
    if (redirectToLogin) {
      await this.router.navigate(['/login']);
    }
  }

  persistSession(token: string, user: AuthUser): void {
    this.token.set(token);
    this.user.set(user);
    this.writeStorage(TOKEN_KEY, token);
    this.writeStorage(USER_KEY, JSON.stringify(user));
  }

  updateStoredUser(user: AuthUser): void {
    this.user.set(user);
    this.writeStorage(USER_KEY, JSON.stringify(user));
  }

  clearSession(): void {
    this.token.set(null);
    this.user.set(null);
    this.removeStorage(TOKEN_KEY);
    this.removeStorage(USER_KEY);
  }

  private readStoredToken(): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
    } catch {
      return null;
    }
  }

  private readStoredUser(): AuthUser | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage errors in restricted environments
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}
