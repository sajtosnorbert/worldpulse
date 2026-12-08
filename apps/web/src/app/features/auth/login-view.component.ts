import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowRight,
  lucideLock,
  lucideMoon,
  lucideRadio,
  lucideShield,
  lucideSun,
  lucideUser,
} from '@ng-icons/lucide';
import type { DemoAccountHint } from '@world-alert/shared';
import { AppStateService } from '@/core/services/app-state.service';
import { AuthService } from '@/core/services/auth.service';
import { ZardAlertComponent } from '@/shared/components/alert';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardInputComponent } from '@/shared/components/input';
import { ZardTooltipImports } from '@/shared/components/tooltip';
import { AppBadgeComponent } from '@/shared/ui/app-badge.component';

@Component({
  selector: 'app-login-view',
  standalone: true,
  imports: [
    FormsModule,
    NgIcon,
    ZardAlertComponent,
    ZardButtonComponent,
    ZardInputComponent,
    ZardTooltipImports,
    AppBadgeComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideArrowRight,
      lucideLock,
      lucideMoon,
      lucideRadio,
      lucideShield,
      lucideSun,
      lucideUser,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-foreground">
      <!-- Theme Switcher -->
      <div class="fixed right-4 top-4">
        <button
          type="button"
          (click)="state.toggleTheme()"
          [attr.aria-label]="state.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          [zTooltip]="state.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          zPosition="left"
          class="flex size-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition hover:text-foreground dark:border-white/12 dark:bg-secondary/80 dark:hover:bg-accent"
        >
          <ng-icon [name]="state.theme() === 'dark' ? 'lucideSun' : 'lucideMoon'" class="size-4" />
        </button>
      </div>

      <div class="w-full max-w-md space-y-6">
        <!-- Brand Mark -->
        <div class="space-y-2 text-center">
          <div class="mx-auto flex size-10 items-center justify-center rounded-lg bg-sky-500/15 text-sky-500 ring-1 ring-sky-500/30">
            <ng-icon name="lucideRadio" class="size-5" />
          </div>
          <h1 class="text-xl font-semibold tracking-tight text-foreground">Sign in to WorldPulse</h1>
          <p class="text-xs text-muted-foreground">
            World Event Alerting Platform · Pre-filled demo credentials for instant evaluation
          </p>
        </div>

        <!-- Sign-In Card -->
        <div class="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
          @if (error()) {
            <z-alert zType="destructive" zTitle="Sign-In Failed" [zDescription]="error()!" />
          }

          <form class="space-y-4" (ngSubmit)="submit()">
            <div class="space-y-1.5">
              <label for="login-email" class="block text-xs font-medium text-foreground">Email</label>
              <input
                z-input
                id="login-email"
                name="email"
                type="email"
                autocomplete="username"
                required
                [value]="email()"
                (input)="email.set($any($event.target).value)"
                placeholder="alex@worldpulse.dev"
                class="font-mono"
              />
            </div>

            <div class="space-y-1.5">
              <label for="login-password" class="block text-xs font-medium text-foreground">Password</label>
              <input
                z-input
                id="login-password"
                name="password"
                type="password"
                autocomplete="current-password"
                required
                [value]="password()"
                (input)="password.set($any($event.target).value)"
                placeholder="••••••••"
                class="font-mono"
              />
            </div>

            <button
              z-button
              type="submit"
              class="w-full"
              [zLoading]="submitting()"
            >
              <span>Sign In</span>
              @if (!submitting()) {
                <ng-icon name="lucideArrowRight" class="size-3.5" />
              }
            </button>
          </form>

          <!-- 1-Click Demo Personas -->
          <div class="space-y-2.5 border-t border-border pt-4">
            <div class="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <span>Demo Accounts (1-Click Sign In)</span>
              <span class="font-mono normal-case text-[10px]">Multi-user isolated</span>
            </div>

            <div class="space-y-2">
              @for (acc of accounts(); track acc.id) {
                <button
                  type="button"
                  [disabled]="submitting()"
                  (click)="quickSignIn(acc)"
                  class="group flex w-full items-center justify-between gap-3 rounded-lg border border-border bg-surface-subtle/70 px-3 py-2.5 text-left transition-[color,background-color,border-color,box-shadow] hover:border-sky-500/50 hover:bg-accent/70 hover:shadow-xs dark:hover:border-sky-400/50 dark:hover:bg-white/[0.06] disabled:opacity-50"
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <div
                      class="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                      [class]="
                        acc.role === 'admin'
                          ? 'bg-sky-500/15 text-sky-500 ring-1 ring-sky-500/30'
                          : 'bg-secondary text-foreground'
                      "
                    >
                      {{ acc.initials }}
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5">
                        <span class="truncate text-xs font-semibold text-foreground">{{ acc.name }}</span>
                        <app-badge [tone]="acc.role === 'admin' ? 'info' : 'neutral'">
                          {{ acc.role }}
                        </app-badge>
                      </div>
                      <div class="truncate font-mono text-[11px] text-muted-foreground">
                        {{ acc.email }} · {{ acc.title }}
                      </div>
                    </div>
                  </div>
                  <ng-icon
                    name="lucideArrowRight"
                    class="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-sky-500"
                  />
                </button>
              }
            </div>
          </div>
        </div>

        <p class="text-center text-[11px] text-muted-foreground">
          Each subscriber has isolated rules, channels, and inbox. Sign in as Ops Admin for global controls.
        </p>
      </div>
    </div>
  `,
})
export class LoginViewComponent implements OnInit {
  protected readonly state = inject(AppStateService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly email = signal('alex@worldpulse.dev');
  protected readonly password = signal('demo1234');
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly fallbackAccounts: DemoAccountHint[] = [
    {
      id: 'user-demo-1',
      email: 'alex@worldpulse.dev',
      password: 'demo1234',
      name: 'Alex Rivera',
      title: 'Risk & Seismic Analyst',
      role: 'user',
      initials: 'AR',
    },
    {
      id: 'user-demo-2',
      email: 'maya@worldpulse.dev',
      password: 'demo1234',
      name: 'Maya Chen',
      title: 'Markets & Macro Desk',
      role: 'user',
      initials: 'MC',
    },
    {
      id: 'user-admin-1',
      email: 'admin@worldpulse.dev',
      password: 'admin1234',
      name: 'Ops Admin',
      title: 'Platform Operations',
      role: 'admin',
      initials: 'OP',
    },
  ];

  protected readonly accounts = computed(() =>
    this.auth.demoAccounts().length > 0 ? this.auth.demoAccounts() : this.fallbackAccounts,
  );

  ngOnInit(): void {
    void this.auth.loadDemoAccounts();
  }

  protected async submit(): Promise<void> {
    this.error.set(null);
    this.submitting.set(true);
    try {
      const res = await this.auth.login(this.email(), this.password());
      this.state.applyTheme(res.user.theme ?? 'dark');
      await this.finishLogin(res.user.role);
    } catch {
      this.error.set('Invalid email or password. Try one of the demo accounts below.');
    } finally {
      this.submitting.set(false);
    }
  }

  protected async quickSignIn(acc: DemoAccountHint): Promise<void> {
    this.email.set(acc.email);
    this.password.set(acc.password);
    await this.submit();
  }

  private async finishLogin(role: 'user' | 'admin'): Promise<void> {
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    const isSafeRelativeRedirect =
      Boolean(redirect) &&
      redirect!.startsWith('/') &&
      !redirect!.startsWith('//') &&
      redirect !== '/login';
    const target = isSafeRelativeRedirect
      ? redirect === '/admin' && role !== 'admin'
        ? '/rules'
        : redirect!
      : role === 'admin'
        ? '/admin'
        : '/rules';
    this.state.resetForAccountSwitch();
    await this.router.navigateByUrl(target);
    void this.state.refreshAll();
    this.state.connectRealtime();
  }
}
