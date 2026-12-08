import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideActivity,
  lucideArrowLeftRight,
  lucideBell,
  lucideGlobe,
  lucideInbox,
  lucideLogOut,
  lucideMenu,
  lucideMoon,
  lucideRadio,
  lucideRefreshCw,
  lucideSend,
  lucideShield,
  lucideSun,
  lucideX,
} from '@ng-icons/lucide';
import { AppStateService, NavSection } from '@/core/services/app-state.service';
import { AuthService } from '@/core/services/auth.service';
import { ZardAlertComponent } from '@/shared/components/alert';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardSkeletonComponent } from '@/shared/components/skeleton';
import { ZardTooltipImports } from '@/shared/components/tooltip';
import { AppViewSkeletonComponent } from '@/shared/ui/view-skeleton.component';

interface NavItem {
  id: NavSection;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    NgIcon,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    ZardButtonComponent,
    ZardAlertComponent,
    ZardSkeletonComponent,
    ZardTooltipImports,
    AppViewSkeletonComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideActivity,
      lucideArrowLeftRight,
      lucideBell,
      lucideGlobe,
      lucideInbox,
      lucideLogOut,
      lucideMenu,
      lucideMoon,
      lucideRadio,
      lucideRefreshCw,
      lucideSend,
      lucideShield,
      lucideSun,
      lucideX,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!auth.isAuthenticated()) {
      <router-outlet />
    } @else {
      <div class="flex min-h-screen bg-background text-foreground">
        <!-- Mobile Sidebar Backdrop -->
        @if (state.mobileNavOpen()) {
          <div
            class="fixed inset-0 z-40 cursor-pointer bg-black/60 backdrop-blur-xs lg:hidden"
            (click)="state.mobileNavOpen.set(false)"
          ></div>
        }

        <!-- Persistent Left Sidebar Workspace Rail -->
        <aside
          aria-label="Primary navigation"
          class="fixed inset-y-0 left-0 z-50 flex w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0"
          [class]="state.mobileNavOpen() ? 'translate-x-0' : '-translate-x-full'"
        >
          <!-- Brand Header -->
          <div class="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
            <div class="flex items-center gap-2.5">
              <div class="flex size-7 items-center justify-center rounded-md bg-sky-500/15 text-sky-500 ring-1 ring-sky-500/30">
                <ng-icon name="lucideRadio" class="size-4" />
              </div>
              <span class="text-sm font-semibold tracking-tight text-sidebar-foreground">
                WorldPulse
              </span>
            </div>

            <button
              type="button"
              aria-label="Close navigation menu"
              (click)="state.mobileNavOpen.set(false)"
              class="rounded-md p-1 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground lg:hidden"
            >
              <ng-icon name="lucideX" class="size-4" />
            </button>
          </div>

          <!-- Navigation Groups -->
          <nav class="flex-1 space-y-6 overflow-y-auto px-3 py-4">
            <!-- Monitoring -->
            <div class="space-y-1">
              <div class="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
                Monitoring
              </div>
              @for (item of monitoringNav; track item.id) {
                <a
                  [routerLink]="['/', item.id]"
                  routerLinkActive=""
                  [routerLinkActiveOptions]="{ exact: true }"
                  ariaCurrentWhenActive="page"
                  (click)="state.mobileNavOpen.set(false)"
                  class="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors"
                  [class]="
                    state.activeSection() === item.id
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                  "
                >
                  <span class="flex items-center gap-2.5">
                    <ng-icon
                      [name]="item.icon"
                      class="size-4"
                      [class]="state.activeSection() === item.id ? 'text-sky-500' : 'text-muted-foreground'"
                    />
                    <span>{{ item.label }}</span>
                  </span>
                  <span class="flex h-4 min-w-6 items-center justify-end gap-1">
                    @if (!state.initialized()) {
                      <z-skeleton
                        [class]="state.activeSection() === item.id ? 'h-3 w-4 bg-foreground/15' : 'h-3 w-4'"
                      />
                    } @else {
                      @if (item.id === 'inbox' && state.unreadInboxCount() > 0) {
                        <span
                          zTooltip="Unread notifications"
                          zPosition="right"
                          class="rounded-full bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums text-sky-500 ring-1 ring-sky-500/30"
                        >
                          {{ state.unreadInboxCount() }}
                        </span>
                      } @else {
                        @if (sectionCount(item.id); as count) {
                          <span class="font-mono text-[11px] leading-none tabular-nums text-muted-foreground">
                            {{ count }}
                          </span>
                        }
                      }
                    }
                  </span>
                </a>
              }
            </div>

            <!-- Integrations -->
            <div class="space-y-1">
              <div class="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
                Integrations
              </div>
              @for (item of integrationNav; track item.id) {
                <a
                  [routerLink]="['/', item.id]"
                  routerLinkActive=""
                  [routerLinkActiveOptions]="{ exact: true }"
                  ariaCurrentWhenActive="page"
                  (click)="state.mobileNavOpen.set(false)"
                  class="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors"
                  [class]="
                    state.activeSection() === item.id
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                  "
                >
                  <span class="flex items-center gap-2.5">
                    <ng-icon
                      [name]="item.icon"
                      class="size-4"
                      [class]="state.activeSection() === item.id ? 'text-sky-500' : 'text-muted-foreground'"
                    />
                    <span>{{ item.label }}</span>
                  </span>
                  <span class="flex h-4 min-w-6 items-center justify-end">
                    @if (!state.initialized()) {
                      <z-skeleton
                        [class]="state.activeSection() === item.id ? 'h-3 w-4 bg-foreground/15' : 'h-3 w-4'"
                      />
                    } @else {
                      @if (sectionCount(item.id); as count) {
                        <span class="font-mono text-[11px] leading-none tabular-nums text-muted-foreground">
                          {{ count }}
                        </span>
                      }
                    }
                  </span>
                </a>
              }
            </div>

            <!-- Admin / Operations (shown for Ops Admin role) -->
            @if (auth.isAdmin()) {
              <div class="space-y-1">
                <div class="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
                  Operations
                </div>
                <a
                  routerLink="/admin"
                  routerLinkActive=""
                  [routerLinkActiveOptions]="{ exact: true }"
                  ariaCurrentWhenActive="page"
                  (click)="state.mobileNavOpen.set(false)"
                  class="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors"
                  [class]="
                    state.activeSection() === 'admin'
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                  "
                >
                  <span class="flex items-center gap-2.5">
                    <ng-icon
                      name="lucideShield"
                      class="size-4"
                      [class]="state.activeSection() === 'admin' ? 'text-sky-500' : 'text-muted-foreground'"
                    />
                    <span>Admin Console</span>
                  </span>
                  @if (state.failedDeliveryCount() > 0) {
                    <span
                      zTooltip="Failed deliveries awaiting retry"
                      zPosition="right"
                      class="rounded-full bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-rose-500 ring-1 ring-rose-500/30"
                    >
                      {{ state.failedDeliveryCount() }}
                    </span>
                  }
                </a>
              </div>
            }
          </nav>

          <!-- Sidebar Footer: Live Telemetry + Demo Switcher + Account + Theme Toggle -->
          <div class="border-t border-sidebar-border p-3 space-y-2.5">
            <!-- Live Telemetry Indicator -->
            <div
              [zTooltip]="
                state.sseConnected()
                  ? 'Connected via Server-Sent Events — updates arrive automatically'
                  : 'Pipeline online — click Sync to refresh'
              "
              zPosition="right"
              class="flex items-center justify-between rounded-md bg-surface-subtle px-2.5 py-1.5 text-[11px]"
            >
              <span class="flex items-center gap-2 text-muted-foreground">
                <span class="relative flex size-2">
                  <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60"></span>
                  <span class="relative inline-flex size-2 rounded-full bg-emerald-500"></span>
                </span>
                {{ state.sseConnected() ? 'Live Stream' : 'Pipeline Online' }}
              </span>
              <span class="flex h-4 min-w-12 items-center justify-end font-mono text-[10px] leading-none tabular-nums text-muted-foreground">
                @if (!state.initialized()) {
                  <z-skeleton class="h-3 w-11" />
                } @else {
                  {{ state.activeRuleCount() }} active
                }
              </span>
            </div>

            <!-- Inline Quick Demo Account Switcher -->
            @if (switcherOpen()) {
              <div class="rounded-md border border-border bg-surface-subtle p-1.5 space-y-1">
                <div class="px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Switch Demo Persona
                </div>
                @for (acc of auth.demoAccounts(); track acc.id) {
                  <button
                    type="button"
                    (click)="switcherOpen.set(false); state.switchAccount(acc)"
                    class="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs transition-colors"
                    [class]="
                      auth.user()?.id === acc.id
                        ? 'bg-sidebar-accent font-semibold text-foreground'
                        : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground'
                    "
                  >
                    <span class="truncate">{{ acc.name }}</span>
                    <span class="font-mono text-[10px] uppercase text-sky-500">{{ acc.role }}</span>
                  </button>
                }
              </div>
            }

            <!-- Account Context + Actions -->
            <div class="flex items-center justify-between gap-1.5 pt-0.5">
              <div class="flex items-center gap-2 min-w-0">
                <div
                  class="flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                  [class]="
                    auth.isAdmin()
                      ? 'bg-sky-500/15 text-sky-500 ring-1 ring-sky-500/30'
                      : 'bg-secondary text-foreground'
                  "
                >
                  {{ auth.user()?.initials ?? 'AR' }}
                </div>
                <div class="min-w-0 leading-tight">
                  <div class="truncate text-xs font-medium text-foreground">
                    {{ auth.user()?.name ?? 'Alex Rivera' }}
                  </div>
                  <div class="truncate text-[11px] text-muted-foreground">
                    {{ auth.user()?.title ?? 'Subscriber' }}
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  (click)="toggleSwitcher()"
                  aria-label="Switch demo account"
                  zTooltip="Switch demo account"
                  class="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition hover:text-foreground dark:border-white/12 dark:bg-secondary/80 dark:hover:border-white/20 dark:hover:bg-accent"
                >
                  <ng-icon name="lucideArrowLeftRight" class="size-3.5" />
                </button>
                <button
                  type="button"
                  (click)="state.toggleTheme()"
                  [attr.aria-label]="state.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
                  [zTooltip]="state.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
                  class="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition hover:text-foreground dark:border-white/12 dark:bg-secondary/80 dark:hover:border-white/20 dark:hover:bg-accent"
                >
                  <ng-icon [name]="state.theme() === 'dark' ? 'lucideSun' : 'lucideMoon'" class="size-3.5" />
                </button>
                <button
                  type="button"
                  (click)="state.signOut()"
                  aria-label="Sign out"
                  zTooltip="Sign out"
                  class="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition hover:text-rose-500 dark:border-white/12 dark:bg-secondary/80 dark:hover:border-white/20 dark:hover:bg-accent"
                >
                  <ng-icon name="lucideLogOut" class="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        <!-- Main Workspace Column -->
        <div class="flex min-w-0 flex-1 flex-col">
          <!-- Slim Top Utility Header -->
          <header class="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
            <div class="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open navigation menu"
                (click)="state.mobileNavOpen.set(true)"
                class="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"
              >
                <ng-icon name="lucideMenu" class="size-4" />
              </button>
              <div class="flex items-center gap-2 text-sm min-w-0">
                <span class="hidden text-muted-foreground sm:inline">Workspace</span>
                <span class="hidden text-muted-foreground/50 sm:inline">/</span>
                <h1 class="truncate font-semibold text-foreground">{{ currentSectionTitle() }}</h1>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <button
                z-button
                type="button"
                zType="ghost"
                zSize="sm"
                zTooltip="Refresh rules, events, and deliveries"
                zPosition="bottom"
                (click)="state.refreshAll()"
                [disabled]="state.loading()"
                class="text-muted-foreground hover:text-foreground"
              >
                <ng-icon
                  name="lucideRefreshCw"
                  class="size-3.5"
                  [class.animate-spin]="state.loading()"
                />
                <span class="hidden sm:inline">Sync</span>
              </button>
            </div>
          </header>

          <!-- Content Canvas -->
          <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            @if (state.loadError(); as error) {
              <div class="mb-6 space-y-3">
                <z-alert
                  zType="destructive"
                  zTitle="API Connection Error"
                  [zDescription]="error"
                />
                <button z-button type="button" zType="outline" zSize="sm" (click)="state.refreshAll()">
                  Retry Connection
                </button>
              </div>
            }

            @if (!routeActivated()) {
              <app-view-skeleton [variant]="state.activeSection()" />
            }
            <router-outlet (activate)="routeActivated.set(true)" />
          </main>
        </div>

        <!-- Top-Right Live Toasts -->
        <div
          aria-live="polite"
          aria-atomic="false"
          class="pointer-events-none fixed right-4 top-16 z-50 flex w-full max-w-sm flex-col gap-2"
        >
          @for (toast of state.toasts(); track toast.id) {
            <div
              role="status"
              class="pointer-events-auto flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-lg backdrop-blur-md"
              [class]="
                toast.kind === 'error'
                  ? 'border-rose-500/30 bg-rose-950/90 text-rose-100 dark:bg-rose-950/90'
                  : toast.kind === 'success'
                    ? 'border-emerald-500/30 bg-card/95 text-foreground'
                    : 'border-border bg-card/95 text-foreground'
              "
            >
              <div class="flex items-start gap-2">
                <span
                  class="mt-1 size-1.5 shrink-0 rounded-full"
                  [class]="
                    toast.kind === 'error'
                      ? 'bg-rose-400'
                      : toast.kind === 'success'
                        ? 'bg-emerald-500'
                        : 'bg-sky-500'
                  "
                ></span>
                <span>{{ toast.text }}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                (click)="state.dismissToast(toast.id)"
                class="text-muted-foreground hover:text-foreground"
              >
                <ng-icon name="lucideX" class="size-3.5" />
              </button>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class AppComponent implements OnInit {
  protected readonly state = inject(AppStateService);
  protected readonly auth = inject(AuthService);
  protected readonly routeActivated = signal(false);
  protected readonly switcherOpen = signal(false);

  protected readonly monitoringNav: NavItem[] = [
    { id: 'rules', label: 'Alert Rules', icon: 'lucideBell' },
    { id: 'inbox', label: 'Notification Inbox', icon: 'lucideInbox' },
    { id: 'events', label: 'World Events', icon: 'lucideGlobe' },
  ];

  protected readonly integrationNav: NavItem[] = [
    { id: 'channels', label: 'Channels', icon: 'lucideSend' },
  ];

  protected readonly currentSectionTitle = computed(() => {
    switch (this.state.activeSection()) {
      case 'rules':
        return 'Alert Rules';
      case 'channels':
        return 'Notification Channels';
      case 'inbox':
        return 'Notification Inbox';
      case 'events':
        return 'World Events';
      case 'admin':
        return 'Admin Console';
    }
  });

  ngOnInit(): void {
    void this.auth.loadDemoAccounts();
    if (this.auth.isAuthenticated()) {
      const savedTheme = this.auth.user()?.theme;
      if (savedTheme === 'light' || savedTheme === 'dark') {
        this.state.applyTheme(savedTheme);
      }
      void this.state.refreshAll();
      this.state.connectRealtime();
    }
  }

  protected toggleSwitcher(): void {
    void this.auth.loadDemoAccounts();
    this.switcherOpen.update((open) => !open);
  }

  protected sectionCount(id: NavSection): number | null {
    switch (id) {
      case 'rules':
        return this.state.rules().length;
      case 'channels':
        return this.state.channels().length;
      case 'inbox':
        return this.state.deliveries().length;
      case 'events':
        return this.state.events().length;
      default:
        return null;
    }
  }
}
