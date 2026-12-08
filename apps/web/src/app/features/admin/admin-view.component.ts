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
  lucideGlobe,
  lucidePower,
  lucideRefreshCw,
  lucideRotateCcw,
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
import { ZardButtonComponent } from '@/shared/components/button';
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
    ZardSwitchComponent,
    SeverityBadgeComponent,
    NotificationPreviewComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideActivity,
      lucideEye,
      lucideGlobe,
      lucidePower,
      lucideRefreshCw,
      lucideRotateCcw,
      lucideX,
      lucideZap,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-lg font-semibold tracking-tight text-foreground">Operations Console</h2>
          <p class="text-xs text-muted-foreground">
            Monitor delivery health, poll live seismic feeds, simulate incidents, and manage provider kill switches.
          </p>
        </div>

        <button z-button type="button" zType="outline" zSize="sm" (click)="state.refreshAll()">
          <ng-icon name="lucideRefreshCw" class="size-3.5" />
          Refresh
        </button>
      </div>

      <!-- Unified Hairline Telemetry Bar (replaces 4 generic KPI boxes) -->
      @if (state.adminOverview(); as overview) {
        <div class="grid divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 lg:divide-x">
          <div class="p-4 space-y-1">
            <div class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Active Rules
            </div>
            <div class="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span class="text-2xl font-semibold text-foreground">{{ overview.kpis.activeRules }}</span>
              <span class="text-xs text-muted-foreground">/ {{ overview.kpis.totalRules }} total</span>
            </div>
            <div class="text-[11px] text-muted-foreground">
              {{ overview.kpis.activeChannels }} active destinations
            </div>
          </div>

          <div class="p-4 space-y-1 sm:border-l sm:border-border lg:border-l-0">
            <div class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Events Ingested
            </div>
            <div class="font-mono text-2xl font-semibold tabular-nums text-foreground">
              {{ overview.kpis.totalEvents }}
            </div>
            <div class="text-[11px] text-muted-foreground">
              Deduplicated by source ID
            </div>
          </div>

          <div class="p-4 space-y-1 sm:border-t sm:border-border lg:border-t-0">
            <div class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Success Rate
            </div>
            <div class="font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {{ overview.kpis.successRate }}%
            </div>
            <div class="text-[11px] text-muted-foreground">
              {{ overview.kpis.deliveriesSent }} delivered
            </div>
          </div>

          <div class="p-4 space-y-1 sm:border-l sm:border-t sm:border-border lg:border-l-0 lg:border-t-0">
            <div class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Failed / Suppressed
            </div>
            <div class="flex items-baseline gap-2 font-mono tabular-nums">
              <span
                class="text-2xl font-semibold"
                [class]="overview.kpis.deliveriesFailed > 0 ? 'text-rose-500' : 'text-foreground'"
              >
                {{ overview.kpis.deliveriesFailed }}
              </span>
              <span class="text-xs text-muted-foreground">
                failed · {{ overview.kpis.deliveriesSuppressed }} suppressed
              </span>
            </div>
            <div class="text-[11px] text-muted-foreground">
              Cooldown & kill-switch audited
            </div>
          </div>
        </div>
      }

      <!-- Operations Command Grid -->
      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Left: Live Feed & Incident Simulator -->
        <section class="overflow-hidden rounded-lg border border-border bg-card lg:col-span-7">
          <!-- Live USGS Feed Bar -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div class="space-y-0.5">
              <div class="flex items-center gap-2">
                <ng-icon name="lucideGlobe" class="size-4 text-sky-500" />
                <h3 class="text-sm font-semibold text-foreground">USGS Seismic Feed</h3>
                <span class="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                  <span class="size-1.5 rounded-full bg-emerald-500"></span>
                  Live GeoJSON
                </span>
              </div>
              <p class="text-xs text-muted-foreground">
                Polls global M4.5+ earthquakes and runs deduplicated matching.
              </p>
            </div>
            <button
              z-button
              type="button"
              zSize="sm"
              [zLoading]="pollingUsgs()"
              (click)="pollUsgsNow()"
            >
              <ng-icon name="lucideActivity" class="size-3.5" />
              Poll Feed Now
            </button>
          </div>

          @if (recentRuns().length > 0) {
            <div class="border-b border-border bg-surface-subtle/60 px-5 py-3 space-y-1.5">
              <div class="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Recent Polls
              </div>
              <div class="space-y-1 max-h-24 overflow-y-auto">
                @for (run of recentRuns(); track run.id) {
                  <div class="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <div class="flex items-center gap-2 min-w-0">
                      <span
                        class="size-1.5 shrink-0 rounded-full"
                        [class]="run.status === 'success' ? 'bg-emerald-500' : 'bg-rose-500'"
                      ></span>
                      <span class="truncate text-foreground">
                        fetched {{ run.fetchedCount }} · +{{ run.insertedCount }} new · {{ run.matchedDeliveries }} alerts
                      </span>
                    </div>
                    <span class="shrink-0 tabular-nums text-muted-foreground">
                      {{ run.finishedAt | date: 'HH:mm:ss' }}
                    </span>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Incident Simulator -->
          <div class="p-5 space-y-3.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <ng-icon name="lucideZap" class="size-4 text-amber-500" />
                <h3 class="text-sm font-semibold text-foreground">Incident Simulator</h3>
              </div>
              <button
                z-button
                type="button"
                zType="ghost"
                zSize="xs"
                (click)="showCustomSim.set(!showCustomSim())"
              >
                {{ showCustomSim() ? 'Close Custom' : '+ Custom Event' }}
              </button>
            </div>

            <div class="grid gap-2 sm:grid-cols-2">
              @for (preset of state.presets(); track preset.id) {
                <button
                  type="button"
                  [disabled]="simulatingId() !== null"
                  (click)="injectPreset(preset)"
                  class="group flex flex-col items-start gap-1.5 rounded-md border border-border bg-surface-subtle/60 p-3 text-left transition hover:border-sky-500/40 hover:bg-surface-subtle disabled:opacity-50"
                >
                  <div class="flex w-full items-center justify-between gap-2">
                    <app-severity-badge [severity]="preset.severity" />
                    <span class="font-mono text-[10px] text-muted-foreground group-hover:text-sky-500 transition-colors">
                      {{ simulatingId() === preset.id ? 'Running...' : 'Trigger ↗' }}
                    </span>
                  </div>
                  <span class="text-xs font-medium text-foreground leading-snug">
                    {{ preset.label }}
                  </span>
                </button>
              }
            </div>

            @if (showCustomSim()) {
              <form
                class="space-y-3 rounded-md border border-border bg-surface-subtle p-4"
                (ngSubmit)="injectCustomEvent()"
              >
                <div class="grid gap-3 sm:grid-cols-2">
                  <div class="space-y-1">
                    <label for="sim-cat" class="text-[11px] font-medium text-foreground">Category</label>
                    <select
                      id="sim-cat"
                      name="simCategory"
                      [value]="customEvent().category"
                      (change)="patchCustom({ category: $any($event.target).value })"
                      class="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                    >
                      <option value="breaking_news">Breaking News</option>
                      <option value="market_movement">Market Movement</option>
                      <option value="natural_disaster">Natural Disaster</option>
                    </select>
                  </div>
                  <div class="space-y-1">
                    <label for="sim-sev" class="text-[11px] font-medium text-foreground">Severity</label>
                    <select
                      id="sim-sev"
                      name="simSeverity"
                      [value]="customEvent().severity"
                      (change)="patchCustom({ severity: $any($event.target).value })"
                      class="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                </div>
                <div class="space-y-1">
                  <label for="sim-title" class="text-[11px] font-medium text-foreground">Title *</label>
                  <input
                    id="sim-title"
                    name="simTitle"
                    type="text"
                    required
                    placeholder="e.g. Emergency outage hits transatlantic fiber hub"
                    [value]="customEvent().title"
                    (input)="patchCustom({ title: $any($event.target).value })"
                    class="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                  />
                </div>
                <div class="space-y-1">
                  <label for="sim-summary" class="text-[11px] font-medium text-foreground">Summary *</label>
                  <textarea
                    id="sim-summary"
                    name="simSummary"
                    rows="2"
                    required
                    placeholder="Short incident summary..."
                    [value]="customEvent().summary"
                    (input)="patchCustom({ summary: $any($event.target).value })"
                    class="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                  ></textarea>
                </div>
                <div class="flex justify-end">
                  <button z-button type="submit" zSize="xs" [zLoading]="simulatingId() === 'custom'">
                    Inject Event
                  </button>
                </div>
              </form>
            }
          </div>
        </section>

        <!-- Right: Global Channel Kill Switches -->
        <section class="overflow-hidden rounded-lg border border-border bg-card lg:col-span-5 flex flex-col">
          <div class="flex items-start gap-2.5 border-b border-border px-5 py-4">
            <ng-icon name="lucidePower" class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <h3 class="text-sm font-semibold text-foreground">Channel Kill Switches</h3>
              <p class="text-xs text-muted-foreground">
                Suspend outbound traffic per provider during downstream outages.
              </p>
            </div>
          </div>

          <div class="divide-y divide-border flex-1">
            @for (ct of state.channelTypes(); track ct.type) {
              <div
                class="flex items-center justify-between gap-3 px-5 py-4 transition-colors"
                [class]="ct.globallyEnabled ? '' : 'bg-rose-500/5'"
              >
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center gap-2">
                    <span
                      class="size-2 rounded-full"
                      [class]="ct.globallyEnabled ? 'bg-emerald-500' : 'bg-rose-500'"
                    ></span>
                    <span class="text-sm font-medium text-foreground">{{ ct.displayName }}</span>
                    <span
                      class="font-mono text-[10px] font-semibold uppercase"
                      [class]="ct.globallyEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'"
                    >
                      {{ ct.globallyEnabled ? 'Active' : 'Halted' }}
                    </span>
                  </div>
                  <p class="text-[11px] text-muted-foreground">
                    {{
                      ct.globallyEnabled
                        ? 'Dispatching matched alerts normally.'
                        : 'Traffic halted — alerts recorded as suppressed.'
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
        </section>
      </div>

      <!-- Dense Operational Delivery Audit Log -->
      <section class="overflow-hidden rounded-lg border border-border bg-card">
        <div class="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 id="audit-table-caption" class="text-sm font-semibold text-foreground">
              Delivery Audit Log
              <span class="ml-1.5 font-mono text-xs font-normal tabular-nums text-muted-foreground">
                ({{ filteredDeliveries().length }})
              </span>
            </h3>
            <p class="text-xs text-muted-foreground">
              Full trace of dispatches, cooldown suppressions, kill-switch blocks, and retries.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              id="admin-status-filter"
              name="adminStatusFilter"
              aria-label="Filter deliveries by status"
              [value]="statusFilter()"
              (change)="statusFilter.set($any($event.target).value)"
              class="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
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
              class="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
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
          class="table-wrapper"
        >
          <table class="text-left text-xs">
            <thead class="bg-surface-subtle text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" class="border-b border-border px-4 py-2.5 font-medium">Time</th>
                <th scope="col" class="border-b border-border px-4 py-2.5 font-medium">Event & Rule</th>
                <th scope="col" class="border-b border-border px-4 py-2.5 font-medium">Channel</th>
                <th scope="col" class="border-b border-border px-4 py-2.5 font-medium">Status</th>
                <th scope="col" class="border-b border-border px-4 py-2.5 font-medium">Tries</th>
                <th scope="col" class="border-b border-border px-4 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border bg-card">
              @for (row of filteredDeliveries(); track row.id) {
                <tr class="transition-colors hover:bg-surface-subtle/60">
                  <td data-label="Time" class="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {{ row.createdAt | date: 'MMM d, HH:mm' }}
                  </td>
                  <td data-label="Event" class="max-w-xs px-4 py-3">
                    <div class="truncate font-medium text-foreground">{{ row.eventTitle ?? row.eventId }}</div>
                    <div class="truncate text-[11px] text-muted-foreground">{{ row.ruleName ?? row.ruleId }}</div>
                  </td>
                  <td data-label="Channel" class="whitespace-nowrap px-4 py-3">
                    <span class="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] uppercase text-foreground">
                      {{ row.channelType }}
                    </span>
                    <div class="mt-0.5 text-[11px] text-muted-foreground">{{ row.channelLabel }}</div>
                  </td>
                  <td data-label="Status" class="max-w-xs px-4 py-3">
                    <div class="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase" [class]="statusTextClass(row.status)">
                      <span class="size-1.5 rounded-full" [class]="statusDotClass(row.status)"></span>
                      {{ row.status }}
                    </div>
                    @if (row.lastError) {
                      <div class="mt-1 break-words font-mono text-[10px] text-rose-500">{{ row.lastError }}</div>
                    }
                    @if (row.suppressionReason) {
                      <div class="mt-1 font-mono text-[10px] text-amber-500">{{ row.suppressionReason }}</div>
                    }
                  </td>
                  <td data-label="Tries" class="px-4 py-3 font-mono tabular-nums text-muted-foreground">
                    {{ row.attemptCount }}
                  </td>
                  <td data-label="Actions" class="whitespace-nowrap px-4 py-3 text-right">
                    <div class="inline-flex items-center gap-1.5">
                      <button
                        z-button
                        type="button"
                        zType="ghost"
                        zSize="xs"
                        (click)="openPayloadPreview(row)"
                      >
                        <ng-icon name="lucideEye" class="size-3" />
                        Inspect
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
                          <ng-icon name="lucideRotateCcw" class="size-3" />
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
      </section>
    </div>

    <!-- Slide-Over Drawer: Delivery Payload Inspector -->
    <dialog
      #previewDialog
      class="drawer-right drawer-sm"
      aria-labelledby="admin-preview-title"
    >
      <div class="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 id="admin-preview-title" class="text-base font-semibold text-foreground">
            Delivery Payload
          </h1>
          @if (inspectedDelivery(); as item) {
            <p class="font-mono text-[11px] text-muted-foreground">
              {{ item.channelType }} · {{ item.status }} · attempt #{{ item.attemptCount }}
            </p>
          }
        </div>
        <button
          z-button
          type="button"
          zType="ghost"
          zSize="icon-sm"
          aria-label="Close payload inspector"
          (click)="closePreview()"
        >
          <ng-icon name="lucideX" />
        </button>
      </div>
      <div class="flex-1 overflow-y-auto p-6">
        <app-notification-preview [rendered]="inspectedDelivery()?.renderedPayload ?? null" />
      </div>
      <div class="flex shrink-0 justify-end border-t border-border bg-card px-6 py-3.5">
        <button z-button type="button" zType="outline" zSize="sm" (click)="closePreview()">
          Close
        </button>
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

  protected statusDotClass(status: DeliveryRecord['status']): string {
    if (status === 'failed') return 'bg-rose-500';
    if (status === 'suppressed') return 'bg-amber-500';
    return 'bg-emerald-500';
  }

  protected statusTextClass(status: DeliveryRecord['status']): string {
    if (status === 'failed') return 'text-rose-500';
    if (status === 'suppressed') return 'text-amber-500';
    return 'text-emerald-600 dark:text-emerald-400';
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
        `USGS poll complete: ${res.run.fetchedCount} fetched, ${res.run.insertedCount} new, ${res.deliveriesTriggered} alerts triggered.`,
      );
    } catch {
      this.state.notify('error', 'USGS live poll failed.');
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
        `Simulated "${preset.label}" → ${res.deliveries.length} delivery record(s).`,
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
        `Custom event injected → ${res.deliveries.length} delivery record(s).`,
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
        `${ct.displayName} ${enabled ? 're-enabled' : 'halted via Kill Switch'}.`,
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
          ? `Retry succeeded on attempt #${updated.attemptCount}.`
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
