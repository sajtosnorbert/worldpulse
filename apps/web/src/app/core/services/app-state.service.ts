import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import type {
  AdminOverview,
  AlertRule,
  ChannelTypeWithStatus,
  DeliveryRecord,
  DemoAccountHint,
  RealtimeUpdateEvent,
  SimulatorPreset,
  UserChannel,
  WorldEvent,
} from '@world-alert/shared';
import { ZardSonnerService } from '@/shared/components/sonner';
import { AlertApiService } from './alert-api.service';
import { AuthService } from './auth.service';

export type WorkspaceRole = 'user' | 'admin';
export type UserTab = 'rules' | 'channels' | 'inbox' | 'events';
export type NavSection = UserTab | 'admin';
export type ThemeMode = 'dark' | 'light';
export type ToastKind = 'success' | 'error' | 'info' | 'warning';

const VALID_SECTIONS: ReadonlySet<NavSection> = new Set<NavSection>([
  'rules',
  'channels',
  'inbox',
  'events',
  'admin',
]);

export function parseSectionFromUrl(url: string): NavSection {
  const segment = url.split(/[?#]/)[0].replace(/^\/+/, '').split('/')[0] as NavSection;
  return VALID_SECTIONS.has(segment) ? segment : 'rules';
}

@Injectable({ providedIn: 'root' })
export class AppStateService implements OnDestroy {
  private readonly api = inject(AlertApiService);
  private readonly auth = inject(AuthService);
  private readonly sonner = inject(ZardSonnerService);
  private readonly router = inject(Router, { optional: true });
  private eventSource: EventSource | null = null;
  private sseRefreshTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly _activeSection = signal<NavSection>(this.readInitialSection());
  readonly activeSection = this._activeSection.asReadonly();
  readonly role = computed<WorkspaceRole>(() => this.auth.user()?.role ?? 'user');
  readonly activeUserTab = computed<UserTab>(() => {
    const sec = this._activeSection();
    return sec === 'admin' ? 'rules' : sec;
  });
  readonly theme = signal<ThemeMode>(this.readInitialTheme());
  readonly mobileNavOpen = signal(false);

  readonly loading = signal(false);
  readonly initialized = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly sseConnected = signal(false);

  readonly channelTypes = signal<ChannelTypeWithStatus[]>([]);
  readonly channels = signal<UserChannel[]>([]);
  readonly rules = signal<AlertRule[]>([]);
  readonly events = signal<WorldEvent[]>([]);
  readonly deliveries = signal<DeliveryRecord[]>([]);
  readonly presets = signal<SimulatorPreset[]>([]);

  readonly adminOverview = signal<AdminOverview | null>(null);
  readonly adminDeliveries = signal<DeliveryRecord[]>([]);
  readonly adminRules = signal<AlertRule[]>([]);

  readonly activeRuleCount = computed(() => this.rules().filter((r) => r.isActive).length);
  readonly unreadInboxCount = computed(() => this.deliveries().filter((d) => !d.readAt).length);
  readonly failedDeliveryCount = computed(
    () => this.adminDeliveries().filter((d) => d.status === 'failed').length,
  );
  readonly disabledChannelTypes = computed(() =>
    this.channelTypes().filter((ct) => !ct.globallyEnabled),
  );

  constructor() {
    this.router?.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        this._activeSection.set(parseSectionFromUrl(e.urlAfterRedirects));
        this.mobileNavOpen.set(false);
      });
  }

  ngOnDestroy(): void {
    this.disconnectRealtime();
  }

  navigateTo(section: NavSection): void {
    this._activeSection.set(section);
    this.mobileNavOpen.set(false);
    void this.router?.navigate(['/', section]);
  }

  applyTheme(mode: ThemeMode): void {
    this.theme.set(mode);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', mode === 'dark');
    }
    try {
      localStorage.setItem('wp-theme', mode);
    } catch {
      // ignore storage errors in restricted environments
    }
  }

  toggleTheme(): void {
    const next: ThemeMode = this.theme() === 'dark' ? 'light' : 'dark';
    this.applyTheme(next);
    if (this.auth.isAuthenticated()) {
      firstValueFrom(this.api.updatePreferences({ theme: next }))
        .then((updatedUser) => {
          this.auth.updateStoredUser(updatedUser);
        })
        .catch(() => {
          // Keep optimistic local theme if offline
        });
    }
  }

  resetForAccountSwitch(): void {
    this.initialized.set(false);
    this.loadError.set(null);
    this.channels.set([]);
    this.rules.set([]);
    this.deliveries.set([]);
    this.adminOverview.set(null);
    this.adminDeliveries.set([]);
    this.adminRules.set([]);
  }

  async switchAccount(acc: DemoAccountHint): Promise<void> {
    try {
      this.disconnectRealtime();
      const res = await this.auth.login(acc.email, acc.password);
      this.applyTheme(res.user.theme ?? 'dark');
      this.resetForAccountSwitch();
      const target = res.user.role === 'admin' ? '/admin' : '/rules';
      await this.router?.navigateByUrl(target);
      await this.refreshAll();
      this.connectRealtime();
      this.notify('info', `Switched to ${res.user.name} (${res.user.role}).`);
    } catch {
      this.notify('error', `Could not switch to ${acc.name}.`);
    }
  }

  async signOut(options?: { revokeOnServer?: boolean }): Promise<void> {
    this.disconnectRealtime();
    this.resetForAccountSwitch();
    await this.auth.logout(true, options?.revokeOnServer ?? true);
  }

  connectRealtime(): void {
    if (typeof EventSource === 'undefined' || !this.auth.isAuthenticated() || this.eventSource) {
      return;
    }

    try {
      const es = new EventSource('/api/events/stream');
      this.eventSource = es;

      es.onopen = () => {
        this.sseConnected.set(true);
      };

      es.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as RealtimeUpdateEvent;
          if (payload.type === 'heartbeat') return;
          this.scheduleRealtimeRefresh();
        } catch {
          // ignore malformed SSE frames
        }
      };

      es.onerror = () => {
        this.sseConnected.set(false);
      };
    } catch {
      this.sseConnected.set(false);
    }
  }

  disconnectRealtime(): void {
    if (this.sseRefreshTimer) {
      clearTimeout(this.sseRefreshTimer);
      this.sseRefreshTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.sseConnected.set(false);
  }

  private scheduleRealtimeRefresh(): void {
    if (this.sseRefreshTimer) clearTimeout(this.sseRefreshTimer);
    this.sseRefreshTimer = setTimeout(() => {
      if (this.auth.isAuthenticated()) {
        void this.refreshAll({ silent: true });
      }
    }, 350);
  }

  async refreshAll(options?: { silent?: boolean }): Promise<void> {
    if (!this.auth.isAuthenticated()) return;

    if (!options?.silent) {
      this.loading.set(true);
      this.loadError.set(null);
    }

    try {
      const isAdmin = this.auth.isAdmin();
      const baseRequests = Promise.all([
        firstValueFrom(this.api.getChannelTypes()),
        firstValueFrom(this.api.getChannels()),
        firstValueFrom(this.api.getRules()),
        firstValueFrom(this.api.getEvents()),
        firstValueFrom(this.api.getUserDeliveries()),
        firstValueFrom(this.api.getSimulatorPresets()),
      ]);

      const adminRequests = isAdmin
        ? Promise.all([
            firstValueFrom(this.api.getAdminOverview()),
            firstValueFrom(this.api.getAdminDeliveries()),
            firstValueFrom(this.api.getAdminRules()),
          ])
        : Promise.resolve<[AdminOverview | null, DeliveryRecord[], AlertRule[]]>([null, [], []]);

      const [[channelTypes, channels, rules, events, deliveries, presets], [overview, adminDeliveries, adminRules]] =
        await Promise.all([baseRequests, adminRequests]);

      this.channelTypes.set(channelTypes);
      this.channels.set(channels);
      this.rules.set(rules);
      this.events.set(events);
      this.deliveries.set(deliveries);
      this.presets.set(presets);
      this.adminOverview.set(overview);
      this.adminDeliveries.set(adminDeliveries);
      this.adminRules.set(adminRules);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        await this.signOut({ revokeOnServer: false });
        return;
      }
      if (!options?.silent) {
        this.loadError.set(
          err instanceof Error
            ? err.message
            : 'Could not reach the WorldPulse API on port 3000.',
        );
      }
    } finally {
      if (!options?.silent) {
        this.loading.set(false);
      }
      this.initialized.set(true);
    }
  }

  notify(kind: ToastKind, text: string): string | number {
    switch (kind) {
      case 'success':
        return this.sonner.success(text);
      case 'error':
        return this.sonner.error(text);
      case 'warning':
        return this.sonner.warning(text);
      case 'info':
      default:
        return this.sonner.info(text);
    }
  }

  dismissToast(id?: string | number): void {
    this.sonner.dismiss(id);
  }

  private readInitialSection(): NavSection {
    const routerUrl = this.router?.url;
    if (routerUrl && routerUrl !== '/') {
      return parseSectionFromUrl(routerUrl);
    }
    if (typeof window !== 'undefined' && window.location?.pathname) {
      return parseSectionFromUrl(window.location.pathname);
    }
    return 'rules';
  }

  private readInitialTheme(): ThemeMode {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'dark';
  }
}
