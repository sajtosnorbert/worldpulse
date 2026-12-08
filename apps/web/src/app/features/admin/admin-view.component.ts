import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideActivity,
  lucideEye,
  lucideFlame,
  lucideGlobe,
  lucidePower,
  lucideRefreshCw,
  lucideRotateCcw,
  lucideShieldAlert,
  lucideX,
  lucideZap,
} from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import {
  ChannelTypeWithStatus,
  DeliveryRecord,
  EventCategory,
  EventSeverity,
  SimulatorPreset,
} from '@/core/models/alert.models';
import { AlertApiService } from '@/core/services/alert-api.service';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardBadgeComponent } from '@/shared/components/badge';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardCardComponent } from '@/shared/components/card';
import { ZardSwitchComponent } from '@/shared/components/switch';
import { NotificationPreviewComponent } from '@/shared/ui/notification-preview.component';
import { SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';

@Component({
  selector: 'app-admin-view',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    NgIcon,
    ZardButtonComponent,
    ZardBadgeComponent,
    ZardCardComponent,
    ZardSwitchComponent,
    SeverityBadgeComponent,
    NotificationPreviewComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideActivity,
      lucideEye,
      lucideFlame,
      lucideGlobe,
      lucidePower,
      lucideRefreshCw,
      lucideRotateCcw,
      lucideShieldAlert,
      lucideX,
      lucideZap,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-xl font-semibold tracking-tight text-slate-900">
              Admin Operations & Governance
            </h2>
            <z-badge zType="outline">x-demo-role: admin</z-badge>
          </div>
          <p class="text-sm text-slate-500">
            Monitor pipeline health, poll live USGS data, inject test incidents, toggle global channel kill switches, and recover failed deliveries.
          </p>
        </div>

        <button z-button type="button" zType="outline" (click)="state.refreshAll()">
          <ng-icon name="lucideRefreshCw" />
          Refresh Telemetry
        </button>
      </div>

      <!-- KPI Strip -->
      @if (state.adminOverview(); as overview) {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <z-card class="p-4 space-y-1">
            <div class="text-xs font-medium text-slate-500">Active Alert Rules</div>
            <div class="text-2xl font-bold text-slate-900">
              {{ overview.kpis.activeRules }}
              <span class="text-sm font-normal text-slate-400">/ {{ overview.kpis.totalRules }}</span>
            </div>
            <div class="text-xs text-slate-500">{{ overview.kpis.activeChannels }} active user destinations</div>
          </z-card>

          <z-card class="p-4 space-y-1">
            <div class="text-xs font-medium text-slate-500">Ingested World Events</div>
            <div class="text-2xl font-bold text-slate-900">{{ overview.kpis.totalEvents }}</div>
            <div class="text-xs text-slate-500">Deduplicated by (source, externalId)</div>
          </z-card>

          <z-card class="p-4 space-y-1">
            <div class="text-xs font-medium text-slate-500">Delivery Success Rate</div>
            <div class="text-2xl font-bold text-emerald-700">{{ overview.kpis.successRate }}%</div>
            <div class="text-xs text-slate-500">{{ overview.kpis.deliveriesSent }} sent successfully</div>
          </z-card>

          <z-card class="p-4 space-y-1">
            <div class="text-xs font-medium text-slate-500">Failed / Suppressed</div>
            <div class="flex items-baseline gap-2">
              <span
                class="text-2xl font-bold"
                [class]="overview.kpis.deliveriesFailed > 0 ? 'text-red-600' : 'text-slate-900'"
              >
                {{ overview.kpis.deliveriesFailed }}
              </span>
              <span class="text-sm text-slate-400">failed · {{ overview.kpis.deliveriesSuppressed }} suppressed</span>
            </div>
            <div class="text-xs text-slate-500">Cooldown & kill-switch guards audited</div>
          </z-card>
        </div>
      }

      <!-- Operations Row: Sources & Simulator (left) + Kill Switches (right) -->
      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Event Sources & Simulator -->
        <z-card class="p-5 space-y-5 lg:col-span-7">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div class="space-y-0.5">
              <div class="flex items-center gap-2">
                <ng-icon name="lucideGlobe" class="text-slate-700" />
                <h3 class="font-semibold text-slate-900">Live Ingestion: USGS Earthquake Feed</h3>
              </div>
              <p class="text-xs text-slate-500">
                Real-time M4.5+ global seismic GeoJSON feed (keyless). Repeated polls safely deduplicate.
              </p>
            </div>
            <button
              z-button
              type="button"
              [zLoading]="pollingUsgs()"
              (click)="pollUsgsNow()"
            >
              <ng-icon name="lucideActivity" />
              Poll Live USGS Now
            </button>
          </div>

          @if (recentRuns().length > 0) {
            <div class="space-y-1.5">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Recent Ingestion Runs
              </div>
              <div class="space-y-1.5 max-h-28 overflow-y-auto">
                @for (run of recentRuns(); track run.id) {
                  <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs border border-slate-200">
                    <div class="flex items-center gap-2">
                      <z-badge [zType]="run.status === 'success' ? 'secondary' : 'destructive'">
                        {{ run.status.toUpperCase() }}
                      </z-badge>
                      <span class="font-medium text-slate-800">
                        Fetched {{ run.fetchedCount }} · Inserted {{ run.insertedCount }} new · {{ run.matchedDeliveries }} deliveries
                      </span>
                    </div>
                    <span class="text-slate-400">{{ run.finishedAt | date: 'shortTime' }}</span>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Deterministic Event Simulator -->
          <div class="space-y-3 border-t border-slate-100 pt-4">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <ng-icon name="lucideZap" class="text-amber-600" />
                <h3 class="font-semibold text-slate-900">Deterministic Event Simulator</h3>
              </div>
              <button
                z-button
                type="button"
                zType="ghost"
                zSize="sm"
                (click)="showCustomSim.set(!showCustomSim())"
              >
                {{ showCustomSim() ? 'Hide Custom Form' : '+ Custom Event' }}
              </button>
            </div>

            <div class="grid gap-2 sm:grid-cols-2">
              @for (preset of state.presets(); track preset.id) {
                <button
                  type="button"
                  [disabled]="simulatingId() !== null"
                  (click)="injectPreset(preset)"
                  class="flex flex-col items-start gap-1 rounded-lg border border-slate-200 bg-white p-3 text-left transition hover:border-slate-900 hover:bg-slate-50 disabled:opacity-50"
                >
                  <div class="flex w-full items-center justify-between gap-2">
                    <app-severity-badge [severity]="preset.severity" />
                    <span class="text-[11px] font-medium text-indigo-700">
                      {{ simulatingId() === preset.id ? 'Injecting...' : 'Trigger →' }}
                    </span>
                  </div>
                  <span class="text-xs font-semibold text-slate-900 leading-snug">
                    {{ preset.label }}
                  </span>
                </button>
              }
            </div>

            @if (showCustomSim()) {
              <form
                class="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                (ngSubmit)="injectCustomEvent()"
              >
                <div class="grid gap-3 sm:grid-cols-2">
                  <div class="space-y-1">
                    <label for="sim-cat" class="text-xs font-medium text-slate-700">Category</label>
                    <select
                      id="sim-cat"
                      [value]="customEvent().category"
                      (change)="patchCustom({ category: $any($event.target).value })"
                      class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="breaking_news">Breaking News</option>
                      <option value="market_movement">Market Movement</option>
                      <option value="natural_disaster">Natural Disaster</option>
                    </select>
                  </div>
                  <div class="space-y-1">
                    <label for="sim-sev" class="text-xs font-medium text-slate-700">Severity</label>
                    <select
                      id="sim-sev"
                      [value]="customEvent().severity"
                      (change)="patchCustom({ severity: $any($event.target).value })"
                      class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                </div>
                <div class="space-y-1">
                  <label for="sim-title" class="text-xs font-medium text-slate-700">Title *</label>
                  <input
                    id="sim-title"
                    type="text"
                    required
                    placeholder="e.g. Emergency outage hits transatlantic fiber hub"
                    [value]="customEvent().title"
                    (input)="patchCustom({ title: $any($event.target).value })"
                    class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div class="space-y-1">
                  <label for="sim-summary" class="text-xs font-medium text-slate-700">Summary *</label>
                  <textarea
                    id="sim-summary"
                    rows="2"
                    required
                    placeholder="Short description of the incident..."
                    [value]="customEvent().summary"
                    (input)="patchCustom({ summary: $any($event.target).value })"
                    class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  ></textarea>
                </div>
                <div class="flex justify-end">
                  <button z-button type="submit" zSize="sm" [zLoading]="simulatingId() === 'custom'">
                    Inject Custom Event
                  </button>
                </div>
              </form>
            }
          </div>
        </z-card>

        <!-- Global Channel Kill Switches -->
        <z-card class="p-5 space-y-4 lg:col-span-5">
          <div class="flex items-start gap-2 border-b border-slate-100 pb-3">
            <ng-icon name="lucidePower" class="mt-0.5 text-slate-700 shrink-0" />
            <div>
              <h3 class="font-semibold text-slate-900">Global Channel Kill Switches</h3>
              <p class="text-xs text-slate-500">
                Halt outbound traffic for a failing provider without deleting user alert rules.
              </p>
            </div>
          </div>

          <div class="space-y-3">
            @for (ct of state.channelTypes(); track ct.type) {
              <div
                class="flex items-center justify-between gap-3 rounded-xl border p-3.5 transition"
                [class]="
                  ct.globallyEnabled
                    ? 'border-slate-200 bg-white'
                    : 'border-red-200 bg-red-50/70'
                "
              >
                <div class="space-y-0.5">
                  <div class="flex items-center gap-2">
                    <span class="text-sm font-semibold text-slate-900">{{ ct.displayName }}</span>
                    <z-badge [zType]="ct.globallyEnabled ? 'secondary' : 'destructive'">
                      {{ ct.globallyEnabled ? 'ACTIVE' : 'DISABLED' }}
                    </z-badge>
                  </div>
                  <p class="text-xs text-slate-500">
                    {{
                      ct.globallyEnabled
                        ? 'Dispatching matched alerts normally.'
                        : 'All matched alerts are suppressed (channel_disabled_globally).'
                    }}
                  </p>
                </div>

                <z-switch
                  [zId]="'kill-switch-' + ct.type"
                  [zChecked]="ct.globallyEnabled"
                  (zCheckedChange)="toggleKillSwitch(ct, $event)"
                >
                  <span class="sr-only">Toggle {{ ct.displayName }} global kill switch</span>
                </z-switch>
              </div>
            }
          </div>
        </z-card>
      </div>

      <!-- Delivery Audit Log (Responsive Semantic Table per Modern Web Guidance) -->
      <z-card class="p-5 space-y-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 id="audit-table-caption" class="font-semibold text-slate-900">
              Global Delivery Audit Log ({{ filteredDeliveries().length }})
            </h3>
            <p class="text-xs text-slate-500">
              Every delivery attempt, cooldown suppression, kill-switch block, and failure recovery is logged.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              id="admin-status-filter"
              name="adminStatusFilter"
              aria-label="Filter deliveries by status"
              [value]="statusFilter()"
              (change)="statusFilter.set($any($event.target).value)"
              class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              <option value="all">All Statuses</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
              <option value="suppressed">Suppressed</option>
            </select>

            <select
              id="admin-channel-filter"
              name="adminChannelFilter"
              aria-label="Filter deliveries by channel"
              [value]="channelFilter()"
              (change)="channelFilter.set($any($event.target).value)"
              class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              <option value="all">All Channels</option>
              @for (ct of state.channelTypes(); track ct.type) {
                <option [value]="ct.type">{{ ct.displayName }}</option>
              }
            </select>
          </div>
        </div>

        <div
          tabindex="0"
          role="region"
          aria-labelledby="audit-table-caption"
          class="table-wrapper rounded-lg border border-slate-200"
        >
          <table class="text-left text-xs">
            <thead class="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th scope="col" class="px-3 py-2.5 font-semibold border-b border-slate-200">Time</th>
                <th scope="col" class="px-3 py-2.5 font-semibold border-b border-slate-200">Event & Rule</th>
                <th scope="col" class="px-3 py-2.5 font-semibold border-b border-slate-200">Channel</th>
                <th scope="col" class="px-3 py-2.5 font-semibold border-b border-slate-200">Status & Diagnostics</th>
                <th scope="col" class="px-3 py-2.5 font-semibold border-b border-slate-200">Attempts</th>
                <th scope="col" class="px-3 py-2.5 font-semibold border-b border-slate-200 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              @for (row of filteredDeliveries(); track row.id) {
                <tr class="hover:bg-slate-50/70">
                  <td data-label="Time" class="px-3 py-2.5 whitespace-nowrap text-slate-500">
                    {{ row.createdAt | date: 'short' }}
                  </td>
                  <td data-label="Event" class="px-3 py-2.5 max-w-xs">
                    <div class="font-semibold text-slate-900 truncate">{{ row.eventTitle ?? row.eventId }}</div>
                    <div class="text-[11px] text-slate-500 truncate">Rule: {{ row.ruleName ?? row.ruleId }}</div>
                  </td>
                  <td data-label="Channel" class="px-3 py-2.5 whitespace-nowrap">
                    <z-badge zType="outline">{{ row.channelType.toUpperCase() }}</z-badge>
                    <div class="text-[11px] text-slate-500 mt-0.5">{{ row.channelLabel }}</div>
                  </td>
                  <td data-label="Status" class="px-3 py-2.5 max-w-xs">
                    <z-badge [zType]="statusBadgeType(row.status)">
                      {{ row.status.toUpperCase() }}
                    </z-badge>
                    @if (row.lastError) {
                      <div class="text-[11px] text-red-600 mt-1 break-words">{{ row.lastError }}</div>
                    }
                    @if (row.suppressionReason) {
                      <div class="text-[11px] text-amber-700 mt-1">{{ row.suppressionReason }}</div>
                    }
                  </td>
                  <td data-label="Attempts" class="px-3 py-2.5 font-mono text-slate-700">
                    {{ row.attemptCount }}
                  </td>
                  <td data-label="Actions" class="px-3 py-2.5 whitespace-nowrap text-right">
                    <div class="inline-flex items-center gap-1.5">
                      <button
                        z-button
                        type="button"
                        zType="outline"
                        zSize="xs"
                        (click)="openPayloadPreview(row)"
                      >
                        <ng-icon name="lucideEye" />
                        Preview
                      </button>
                      @if (row.status !== 'sent') {
                        <button
                          z-button
                          type="button"
                          zType="default"
                          zSize="xs"
                          [zLoading]="retryingId() === row.id"
                          (click)="retryDelivery(row)"
                        >
                          <ng-icon name="lucideRotateCcw" />
                          Retry
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </z-card>
    </div>

    <!-- Native <dialog> for inspecting a delivery payload -->
    <dialog #previewDialog aria-labelledby="admin-preview-title">
      <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <h1 id="admin-preview-title" class="text-base font-semibold text-slate-900">
          Delivery Payload Inspector
        </h1>
        <button
          z-button
          type="button"
          zType="ghost"
          zSize="icon-sm"
          aria-label="Close preview"
          (click)="closePreview()"
        >
          <ng-icon name="lucideX" />
        </button>
      </div>
      <div class="p-6 max-h-[75dvh] overflow-y-auto">
        <app-notification-preview [rendered]="inspectedDelivery()?.renderedPayload ?? null" />
      </div>
    </dialog>
  `,
})
export class AdminViewComponent {
  protected readonly state = inject(AppStateService);
  private readonly api = inject(AlertApiService);
  private readonly previewDialog = viewChild<ElementRef<HTMLDialogElement>>('previewDialog');

  protected readonly pollingUsgs = signal(false);
  protected readonly simulatingId = signal<string | null>(null);
  protected readonly retryingId = signal<string | null>(null);
  protected readonly showCustomSim = signal(false);

  protected readonly statusFilter = signal('all');
  protected readonly channelFilter = signal('all');
  protected readonly inspectedDelivery = signal<DeliveryRecord | null>(null);

  protected readonly customEvent = signal<{
    category: EventCategory;
    severity: EventSeverity;
    title: string;
    summary: string;
  }>({
    category: 'breaking_news',
    severity: 'critical',
    title: '',
    summary: '',
  });

  protected readonly recentRuns = computed(
    () => this.state.adminOverview()?.recentSourceRuns ?? [],
  );

  protected readonly filteredDeliveries = computed(() => {
    const st = this.statusFilter();
    const ch = this.channelFilter();
    return this.state.adminDeliveries().filter((row) => {
      if (st !== 'all' && row.status !== st) return false;
      if (ch !== 'all' && row.channelType !== ch) return false;
      return true;
    });
  });

  protected statusBadgeType(status: DeliveryRecord['status']) {
    if (status === 'failed') return 'destructive' as const;
    if (status === 'suppressed') return 'outline' as const;
    return 'secondary' as const;
  }

  protected patchCustom(partial: Partial<{
    category: EventCategory;
    severity: EventSeverity;
    title: string;
    summary: string;
  }>): void {
    this.customEvent.update((prev) => ({ ...prev, ...partial }));
  }

  protected async pollUsgsNow(): Promise<void> {
    this.pollingUsgs.set(true);
    try {
      const res = await firstValueFrom(this.api.pollUsgsNow());
      await this.state.refreshAll();
      this.state.notify(
        'success',
        `USGS poll complete: ${res.run.fetchedCount} fetched, ${res.run.insertedCount} new events, ${res.deliveriesTriggered} deliveries triggered.`,
      );
    } catch {
      this.state.notify('error', 'USGS live poll failed. Check network connectivity.');
    } finally {
      this.pollingUsgs.set(false);
    }
  }

  protected async injectPreset(preset: SimulatorPreset): Promise<void> {
    this.simulatingId.set(preset.id);
    try {
      const res = await firstValueFrom(
        this.api.simulateEvent({
          category: preset.category,
          severity: preset.severity,
          title: preset.title,
          summary: preset.summary,
          region: preset.region,
          url: preset.url,
          metrics: preset.metrics,
          tags: preset.tags,
        }),
      );
      await this.state.refreshAll();
      this.state.notify(
        'success',
        `Simulated "${preset.label}" → ${res.deliveries.length} delivery record(s) created.`,
      );
    } catch {
      this.state.notify('error', 'Event simulation failed.');
    } finally {
      this.simulatingId.set(null);
    }
  }

  protected async injectCustomEvent(): Promise<void> {
    const c = this.customEvent();
    if (!c.title.trim() || !c.summary.trim()) return;
    this.simulatingId.set('custom');
    try {
      const res = await firstValueFrom(
        this.api.simulateEvent({
          category: c.category,
          severity: c.severity,
          title: c.title,
          summary: c.summary,
          region: 'Global',
          tags: ['simulated', 'custom'],
        }),
      );
      this.customEvent.set({
        category: c.category,
        severity: 'high',
        title: '',
        summary: '',
      });
      await this.state.refreshAll();
      this.state.notify(
        'success',
        `Custom event injected → ${res.deliveries.length} delivery record(s) created.`,
      );
    } catch {
      this.state.notify('error', 'Failed to inject custom event.');
    } finally {
      this.simulatingId.set(null);
    }
  }

  protected async toggleKillSwitch(ct: ChannelTypeWithStatus, enabled: boolean): Promise<void> {
    try {
      await firstValueFrom(this.api.toggleGlobalChannel(ct.type, enabled));
      await this.state.refreshAll();
      this.state.notify(
        enabled ? 'success' : 'info',
        `${ct.displayName} global delivery ${enabled ? 're-enabled' : 'disabled via Kill Switch'}.`,
      );
    } catch {
      this.state.notify('error', 'Failed to toggle channel kill switch.');
    }
  }

  protected async retryDelivery(row: DeliveryRecord): Promise<void> {
    this.retryingId.set(row.id);
    try {
      const updated = await firstValueFrom(this.api.retryDelivery(row.id));
      await this.state.refreshAll();
      this.state.notify(
        updated.status === 'sent' ? 'success' : 'error',
        updated.status === 'sent'
          ? `Retry succeeded on attempt #${updated.attemptCount}!`
          : `Retry failed: ${updated.lastError}`,
      );
    } catch (err: unknown) {
      const msg = (err as { error?: { message?: string } })?.error?.message ?? 'Retry failed.';
      this.state.notify('error', msg);
    } finally {
      this.retryingId.set(null);
    }
  }

  protected openPayloadPreview(row: DeliveryRecord): void {
    this.inspectedDelivery.set(row);
    this.previewDialog()?.nativeElement.showModal();
  }

  protected closePreview(): void {
    this.previewDialog()?.nativeElement.close();
  }
}
