import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import type {
  AdminOverview,
  AlertRule,
  ChannelTypeWithStatus,
  DeliveryRecord,
  SimulatorPreset,
  UserChannel,
  WorldEvent,
} from '@world-alert/shared';
import { AlertApiService } from './alert-api.service';

export type WorkspaceRole = 'user' | 'admin';
export type UserTab = 'rules' | 'channels' | 'inbox' | 'events';
export type NavSection = UserTab | 'admin';
export type ThemeMode = 'dark' | 'light';
export type ToastKind = 'success' | 'error' | 'info';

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

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
}

@Injectable({ providedIn: 'root' })
export class AppStateService {
  private readonly api = inject(AlertApiService);
  private readonly router = inject(Router, { optional: true });
  private toastSeq = 0;

  private readonly _activeSection = signal<NavSection>(this.readInitialSection());
  readonly activeSection = this._activeSection.asReadonly();
  readonly role = computed<WorkspaceRole>(() =>
    this._activeSection() === 'admin' ? 'admin' : 'user',
  );
  readonly activeUserTab = computed<UserTab>(() => {
    const sec = this._activeSection();
    return sec === 'admin' ? 'rules' : sec;
  });
  readonly theme = signal<ThemeMode>(this.readInitialTheme());
  readonly mobileNavOpen = signal(false);

  readonly loading = signal(false);
  readonly initialized = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly channelTypes = signal<ChannelTypeWithStatus[]>([]);
  readonly channels = signal<UserChannel[]>([]);
  readonly rules = signal<AlertRule[]>([]);
  readonly events = signal<WorldEvent[]>([]);
  readonly deliveries = signal<DeliveryRecord[]>([]);
  readonly presets = signal<SimulatorPreset[]>([]);

  readonly adminOverview = signal<AdminOverview | null>(null);
  readonly adminDeliveries = signal<DeliveryRecord[]>([]);

  readonly toasts = signal<ToastMessage[]>([]);

  readonly activeRuleCount = computed(() => this.rules().filter((r) => r.isActive).length);
  readonly failedDeliveryCount = computed(
    () => this.adminDeliveries().filter((d) => d.status === 'failed').length,
  );
  readonly disabledChannelTypes = computed(() =>
    this.channelTypes().filter((ct) => !ct.globallyEnabled),
  );

  constructor() {
    this.router?.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this._activeSection.set(parseSectionFromUrl(e.urlAfterRedirects));
        this.mobileNavOpen.set(false);
      });
  }

  navigateTo(section: NavSection): void {
    this._activeSection.set(section);
    this.mobileNavOpen.set(false);
    void this.router?.navigate(['/', section]);
  }

  toggleTheme(): void {
    const next: ThemeMode = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
    try {
      localStorage.setItem('wp-theme', next);
    } catch {
      // ignore storage errors in restricted environments
    }
  }

  async refreshAll(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const [channelTypes, channels, rules, events, deliveries, presets, overview, adminDeliveries] =
        await Promise.all([
          firstValueFrom(this.api.getChannelTypes()),
          firstValueFrom(this.api.getChannels()),
          firstValueFrom(this.api.getRules()),
          firstValueFrom(this.api.getEvents()),
          firstValueFrom(this.api.getUserDeliveries()),
          firstValueFrom(this.api.getSimulatorPresets()),
          firstValueFrom(this.api.getAdminOverview()),
          firstValueFrom(this.api.getAdminDeliveries()),
        ]);

      this.channelTypes.set(channelTypes);
      this.channels.set(channels);
      this.rules.set(rules);
      this.events.set(events);
      this.deliveries.set(deliveries);
      this.presets.set(presets);
      this.adminOverview.set(overview);
      this.adminDeliveries.set(adminDeliveries);
    } catch (err) {
      this.loadError.set(
        err instanceof Error
          ? err.message
          : 'Could not reach the WorldPulse API on port 3000.',
      );
    } finally {
      this.loading.set(false);
      this.initialized.set(true);
    }
  }

  notify(kind: ToastKind, text: string): void {
    const id = ++this.toastSeq;
    this.toasts.update((list) => [...list, { id, kind, text }]);
    setTimeout(() => {
      this.dismissToast(id);
    }, 4500);
  }

  dismissToast(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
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
