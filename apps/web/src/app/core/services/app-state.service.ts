import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AdminOverview,
  AlertRule,
  ChannelTypeWithStatus,
  DeliveryRecord,
  SimulatorPreset,
  UserChannel,
  WorldEvent,
} from '../models/alert.models';
import { AlertApiService } from './alert-api.service';

export type WorkspaceRole = 'user' | 'admin';
export type UserTab = 'rules' | 'channels' | 'inbox' | 'events';
export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
}

@Injectable({ providedIn: 'root' })
export class AppStateService {
  private readonly api = inject(AlertApiService);
  private toastSeq = 0;

  readonly role = signal<WorkspaceRole>('user');
  readonly activeUserTab = signal<UserTab>('rules');

  readonly loading = signal(false);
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
          : 'Could not reach the WorldPulse API (is apps/api running on port 3000?).',
      );
    } finally {
      this.loading.set(false);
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
}
