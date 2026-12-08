import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideActivity,
  lucideDownload,
  lucideEye,
  lucideGlobe,
  lucidePower,
  lucideRefreshCw,
  lucideRotateCcw,
  lucideSearch,
  lucideShield,
  lucideZap,
} from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import type {
  AlertRule,
  ChannelTypeWithStatus,
  DeliveryRecord,
  EventCategory,
  EventSeverity,
  LiveSourceKey,
  SimulatorPreset,
} from '@world-alert/shared';
import { AlertApiService } from '@/core/services/alert-api.service';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardDialogImports } from '@/shared/components/dialog';
import { ZardInputComponent } from '@/shared/components/input';
import { ZardInputGroupImports } from '@/shared/components/input-group';
import { ZardSelectImports } from '@/shared/components/select';
import { ZardSwitchComponent } from '@/shared/components/switch';
import { ZardTableImports } from '@/shared/components/table';
import { ZardTextareaComponent } from '@/shared/components/textarea';
import { ZardTooltipImports } from '@/shared/components/tooltip';
import { AppBadgeComponent, DeliveryStatusBadgeComponent } from '@/shared/ui/app-badge.component';
import { NotificationPreviewComponent } from '@/shared/ui/notification-preview.component';
import { SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';
import { extractSingleSelectValue, formatCategoryLabel } from '@/shared/ui/ui-helpers';
import { AppViewSkeletonComponent } from '@/shared/ui/view-skeleton.component';

@Component({
  selector: 'app-admin-view',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    NgIcon,
    ZardButtonComponent,
    ZardDialogImports,
    ZardInputComponent,
    ZardInputGroupImports,
    ZardSelectImports,
    ZardSwitchComponent,
    ZardTableImports,
    ZardTextareaComponent,
    ZardTooltipImports,
    AppBadgeComponent,
    AppViewSkeletonComponent,
    DeliveryStatusBadgeComponent,
    SeverityBadgeComponent,
    NotificationPreviewComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideActivity,
      lucideDownload,
      lucideEye,
      lucideGlobe,
      lucidePower,
      lucideRefreshCw,
      lucideRotateCcw,
      lucideSearch,
      lucideShield,
      lucideZap,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!state.initialized()) {
      <app-view-skeleton variant="admin" />
    } @else {
      <div class="space-y-6">
        <!-- Header -->
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="text-lg font-semibold tracking-tight text-foreground">Operations Console</h2>
            <p class="text-xs text-muted-foreground">
              Monitor delivery health, poll live keyless feeds, simulate incidents, oversee user rules, and manage provider kill switches.
            </p>
          </div>

          <button
            z-button
            type="button"
            zType="outline"
            zSize="sm"
            [disabled]="state.loading()"
            (click)="state.refreshAll()"
          >
            <ng-icon
              name="lucideRefreshCw"
              class="size-3.5"
              [class.animate-spin]="state.loading()"
            />
            Refresh
          </button>
        </div>

        <!-- Unified Hairline Telemetry Bar -->
        @if (state.adminOverview(); as overview) {
          <div class="grid divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 lg:divide-x">
            <div class="min-h-[102px] p-4 space-y-1">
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

            <div class="min-h-[102px] p-4 space-y-1 sm:border-l sm:border-border lg:border-l-0">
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

            <div class="min-h-[102px] p-4 space-y-1 sm:border-t sm:border-border lg:border-t-0">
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

            <div class="min-h-[102px] p-4 space-y-1 sm:border-l sm:border-t sm:border-border lg:border-l-0 lg:border-t-0">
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
          <!-- Left: Live Keyless Event Feeds + Auto-Poll + Incident Simulator -->
          <section class="min-h-[308px] overflow-hidden rounded-lg border border-border bg-card lg:col-span-7">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div class="space-y-0.5">
                <div class="flex items-center gap-2">
                  <ng-icon name="lucideGlobe" class="size-4 text-sky-500" />
                  <h3 class="text-sm font-semibold text-foreground">Live Keyless World Feeds</h3>
                  <app-badge tone="success" [dot]="true">3 Active Sources</app-badge>
                </div>
                <p class="text-xs text-muted-foreground">
                  Zero-API-key feeds for Disasters (USGS), Breaking News (BBC RSS), and Markets (CoinGecko/Binance).
                </p>
              </div>
              <button
                z-button
                type="button"
                zSize="sm"
                zTooltip="Fetch latest USGS earthquakes, BBC World RSS headlines, and CoinGecko/Binance market moves"
                [zLoading]="pollingSource() === 'all'"
                (click)="pollAllNow()"
              >
                @if (pollingSource() !== 'all') {
                  <ng-icon name="lucideActivity" class="size-3.5" />
                }
                Poll All Feeds
              </button>
            </div>

            <!-- Per-Source Poll Strip & Auto-Polling Controls -->
            @if (state.adminOverview()?.autoPoll; as autoPoll) {
              <div class="divide-y divide-border border-b border-border">
                @for (src of autoPoll.sources; track src.key) {
                  <div class="flex items-center justify-between gap-3 px-5 py-2.5 text-xs">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="font-medium text-foreground">{{ src.label }}</span>
                        <app-badge tone="neutral">{{ formatCat(src.category) }}</app-badge>
                      </div>
                      <p class="truncate text-[11px] text-muted-foreground">{{ src.description }}</p>
                    </div>
                    <button
                      z-button
                      type="button"
                      zType="outline"
                      zSize="xs"
                      [disabled]="pollingSource() !== null"
                      (click)="pollSingleSource(src.key)"
                    >
                      <ng-icon
                        name="lucideRefreshCw"
                        class="size-3"
                        [class.animate-spin]="pollingSource() === src.key"
                      />
                      Poll
                    </button>
                  </div>
                }

                <!-- Scheduled Background Auto-Polling Control -->
                <div class="flex flex-wrap items-center justify-between gap-3 bg-surface-subtle/50 px-5 py-2.5 text-xs">
                  <div class="flex items-center gap-2.5">
                    <z-switch
                      zId="auto-poll-toggle"
                      [zChecked]="autoPoll.enabled"
                      (zCheckedChange)="toggleAutoPoll($event)"
                    >
                      <span class="text-xs font-medium text-foreground">Scheduled Auto-Poll</span>
                    </z-switch>
                    <app-badge
                      [tone]="autoPoll.enabled ? 'info' : 'neutral'"
                      [dot]="true"
                      [zTooltip]="
                        autoPoll.enabled
                          ? 'Background scheduler automatically polls all 3 live feeds'
                          : 'Manual mode — toggle switch to enable periodic polling'
                      "
                    >
                      {{ autoPoll.enabled ? 'Every ' + autoPoll.intervalSeconds + 's' : 'Manual' }}
                    </app-badge>
                  </div>
                  <div class="flex items-center gap-2">
                    <span id="autopoll-interval-label" class="text-[11px] text-muted-foreground">Interval</span>
                    <z-select
                      id="autopoll-interval"
                      aria-labelledby="autopoll-interval-label"
                      class="w-24"
                      zSize="sm"
                      [zValue]="String(autoPoll.intervalSeconds)"
                      (zSelectionChange)="changeAutoPollInterval($event)"
                    >
                      <z-select-item zValue="60">60s</z-select-item>
                      <z-select-item zValue="120">2 min</z-select-item>
                      <z-select-item zValue="300">5 min</z-select-item>
                    </z-select>
                  </div>
                </div>
              </div>
            }

            @if (recentRuns().length > 0) {
              <div class="border-b border-border bg-surface-subtle/60 px-5 py-3 space-y-1.5">
                <div class="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Recent Polls
                </div>
                <div class="scrollbar-thin space-y-1 max-h-24 overflow-y-auto">
                  @for (run of recentRuns(); track run.id) {
                    <div class="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <div class="flex items-center gap-2 min-w-0">
                        <span
                          class="size-1.5 shrink-0 rounded-full"
                          [class]="run.status === 'success' ? 'bg-emerald-500' : 'bg-rose-500'"
                        ></span>
                        <span class="shrink-0 text-sky-600 dark:text-sky-400">{{ run.sourceName }}</span>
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
                    class="group flex flex-col items-start gap-1.5 rounded-md border border-border bg-surface-subtle/60 p-3 text-left transition-[color,background-color,border-color,box-shadow] hover:border-sky-500/50 hover:bg-accent/70 hover:shadow-xs dark:hover:border-sky-400/50 dark:hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    <div class="flex w-full items-center justify-between gap-2">
                      <app-severity-badge [severity]="preset.severity" />
                      <span class="font-mono text-[10px] text-muted-foreground group-hover:text-sky-500 transition-colors">
                        {{ simulatingId() === preset.id ? 'Running...' : 'Trigger ↗' }}
                      </span>
                    </div>
                    <span class="text-xs font-medium text-foreground leading-snug transition-colors group-hover:text-sky-600 dark:group-hover:text-sky-300">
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
                    <div class="space-y-1.5">
                      <span id="sim-cat-label" class="block text-[11px] font-medium text-foreground">Category</span>
                      <z-select
                        id="sim-cat"
                        aria-labelledby="sim-cat-label"
                        class="w-full"
                        zSize="sm"
                        [zValue]="customEvent().category"
                        (zSelectionChange)="onCustomCategoryChange($event)"
                      >
                        <z-select-item zValue="breaking_news">Breaking News</z-select-item>
                        <z-select-item zValue="market_movement">Market Movement</z-select-item>
                        <z-select-item zValue="natural_disaster">Natural Disaster</z-select-item>
                      </z-select>
                    </div>
                    <div class="space-y-1.5">
                      <span id="sim-sev-label" class="block text-[11px] font-medium text-foreground">Severity</span>
                      <z-select
                        id="sim-sev"
                        aria-labelledby="sim-sev-label"
                        class="w-full"
                        zSize="sm"
                        [zValue]="customEvent().severity"
                        (zSelectionChange)="onCustomSeverityChange($event)"
                      >
                        <z-select-item zValue="low">Low</z-select-item>
                        <z-select-item zValue="medium">Medium</z-select-item>
                        <z-select-item zValue="high">High</z-select-item>
                        <z-select-item zValue="critical">Critical</z-select-item>
                      </z-select>
                    </div>
                  </div>
                  <div class="space-y-1.5">
                    <label for="sim-title" class="block text-[11px] font-medium text-foreground">Title *</label>
                    <input
                      z-input
                      id="sim-title"
                      name="simTitle"
                      type="text"
                      required
                      placeholder="e.g. Emergency outage hits transatlantic fiber hub"
                      [value]="customEvent().title"
                      (input)="patchCustom({ title: $any($event.target).value })"
                    />
                  </div>
                  <div class="space-y-1.5">
                    <label for="sim-summary" class="block text-[11px] font-medium text-foreground">Summary *</label>
                    <textarea
                      z-textarea
                      id="sim-summary"
                      name="simSummary"
                      rows="2"
                      required
                      placeholder="Short incident summary..."
                      [value]="customEvent().summary"
                      (input)="patchCustom({ summary: $any($event.target).value })"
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

          <!-- Right: Global Channel Kill Switches + All-Users Rules Oversight -->
          <div class="space-y-6 lg:col-span-5">
            <!-- Channel Kill Switches -->
            <section class="overflow-hidden rounded-lg border border-border bg-card flex flex-col">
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
                    class="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors"
                    [class]="ct.globallyEnabled ? '' : 'bg-rose-500/5'"
                  >
                    <div class="space-y-1 min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="text-sm font-medium text-foreground">{{ ct.displayName }}</span>
                        <app-badge [tone]="ct.globallyEnabled ? 'success' : 'danger'" [dot]="true">
                          {{ ct.globallyEnabled ? 'Active' : 'Halted' }}
                        </app-badge>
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

            <!-- Cross-User Alert Rules Oversight -->
            <section class="overflow-hidden rounded-lg border border-border bg-card">
              <div class="flex items-start gap-2.5 border-b border-border px-5 py-4">
                <ng-icon name="lucideShield" class="mt-0.5 size-4 shrink-0 text-sky-500" />
                <div>
                  <h3 class="text-sm font-semibold text-foreground">
                    All Subscribers' Rules
                    <span class="ml-1 font-mono text-xs font-normal tabular-nums text-muted-foreground">
                      ({{ state.adminRules().length }})
                    </span>
                  </h3>
                  <p class="text-xs text-muted-foreground">
                    Inspect rules across all users and pause noisy rules globally.
                  </p>
                </div>
              </div>

              <div class="scrollbar-thin divide-y divide-border max-h-72 overflow-y-auto">
                @for (rule of state.adminRules(); track rule.id) {
                  <div
                    class="flex items-center justify-between gap-3 px-5 py-3 transition-colors"
                    [class.opacity-60]="!rule.isActive"
                  >
                    <div class="min-w-0 space-y-1">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="truncate text-xs font-medium text-foreground">{{ rule.name }}</span>
                        <app-severity-badge [severity]="rule.minSeverity" />
                      </div>
                      <div class="truncate font-mono text-[10px] text-muted-foreground">
                        {{ rule.userName ?? rule.userId }} · {{ formatCat(rule.category) }}
                        @if (rule.regionFilter) {
                          · {{ rule.regionFilter }}
                        }
                      </div>
                    </div>

                    <z-switch
                      [zId]="'admin-rule-' + rule.id"
                      [zChecked]="rule.isActive"
                      (zCheckedChange)="toggleUserRule(rule, $event)"
                    >
                      <span class="sr-only">Toggle {{ rule.name }}</span>
                    </z-switch>
                  </div>
                }
              </div>
            </section>
          </div>
        </div>

        <!-- Dense Operational Delivery Audit Log (Search + Select filters + Bulk Retry + CSV Export + Zard Table) -->
        <section class="min-h-[260px] overflow-hidden rounded-lg border border-border bg-card">
          <div class="flex flex-col gap-3 border-b border-border px-5 py-4">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                @if (state.failedDeliveryCount() > 0) {
                  <button
                    z-button
                    type="button"
                    zSize="sm"
                    zTooltip="Re-attempt all failed deliveries across globally enabled channels"
                    [disabled]="retryingAll()"
                    (click)="retryAllFailed()"
                  >
                    <ng-icon
                      name="lucideRotateCcw"
                      class="size-3.5"
                      [class.animate-spin]="retryingAll()"
                    />
                    Retry All Failed ({{ state.failedDeliveryCount() }})
                  </button>
                }

                <button
                  z-button
                  type="button"
                  zType="outline"
                  zSize="sm"
                  zTooltip="Download the currently filtered delivery audit rows as CSV"
                  [disabled]="filteredDeliveries().length === 0"
                  (click)="exportAuditCsv()"
                >
                  <ng-icon name="lucideDownload" class="size-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div class="w-full sm:max-w-xs">
                <z-input-group class="bg-background">
                  <z-input-group-addon>
                    <ng-icon name="lucideSearch" class="size-3.5 text-muted-foreground" />
                  </z-input-group-addon>
                  <input
                    z-input
                    id="admin-audit-search"
                    name="adminAuditSearch"
                    type="search"
                    aria-label="Search delivery audit log"
                    placeholder="Search event, rule, channel, error..."
                    [value]="auditSearch()"
                    (input)="auditSearch.set($any($event.target).value)"
                  />
                </z-input-group>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <z-select
                  id="admin-status-filter"
                  class="w-36"
                  zSize="sm"
                  [zValue]="statusFilter()"
                  zPlaceholder="All Statuses"
                  (zSelectionChange)="statusFilter.set(asSingle($event))"
                >
                  <z-select-item zValue="all">All Statuses</z-select-item>
                  <z-select-item zValue="sent">Sent</z-select-item>
                  <z-select-item zValue="failed">Failed</z-select-item>
                  <z-select-item zValue="suppressed">Suppressed</z-select-item>
                </z-select>

                <z-select
                  id="admin-channel-filter"
                  class="w-40"
                  zSize="sm"
                  [zValue]="channelFilter()"
                  zPlaceholder="All Channels"
                  (zSelectionChange)="channelFilter.set(asSingle($event))"
                >
                  <z-select-item zValue="all">All Channels</z-select-item>
                  @for (ct of state.channelTypes(); track ct.type) {
                    <z-select-item [zValue]="ct.type">{{ ct.displayName }}</z-select-item>
                  }
                </z-select>
              </div>
            </div>
          </div>

          <div
            tabindex="0"
            role="region"
            aria-labelledby="audit-table-caption"
            class="table-wrapper scrollbar-thin"
          >
            <table z-table zSize="compact" class="text-left text-xs">
              <thead z-table-header class="bg-surface-subtle text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr z-table-row>
                  <th z-table-head scope="col" class="px-4 py-2.5 font-medium">Time</th>
                  <th z-table-head scope="col" class="px-4 py-2.5 font-medium">Event & Rule</th>
                  <th z-table-head scope="col" class="px-4 py-2.5 font-medium">Channel</th>
                  <th z-table-head scope="col" class="px-4 py-2.5 font-medium">Status</th>
                  <th z-table-head scope="col" class="px-4 py-2.5 font-medium">Tries</th>
                  <th z-table-head scope="col" class="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody z-table-body class="divide-y divide-border bg-card">
                @for (row of filteredDeliveries(); track row.id) {
                  <tr z-table-row class="transition-colors hover:bg-surface-subtle/80 dark:hover:bg-white/[0.04]">
                    <td z-table-cell data-label="Time" class="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-muted-foreground">
                      {{ row.createdAt | date: 'MMM d, HH:mm' }}
                    </td>
                    <td z-table-cell data-label="Event" class="max-w-xs px-4 py-3">
                      <div class="truncate font-medium text-foreground">{{ row.eventTitle ?? row.eventId }}</div>
                      <div class="truncate text-[11px] text-muted-foreground">{{ row.ruleName ?? row.ruleId }}</div>
                    </td>
                    <td z-table-cell data-label="Channel" class="whitespace-nowrap px-4 py-3">
                      <app-badge tone="neutral">{{ row.channelType }}</app-badge>
                      <div class="mt-1 text-[11px] text-muted-foreground">{{ row.channelLabel }}</div>
                    </td>
                    <td z-table-cell data-label="Status" class="max-w-xs px-4 py-3">
                      <app-delivery-status-badge [status]="row.status" />
                      @if (row.lastError) {
                        <div class="mt-1 break-words font-mono text-[10px] text-rose-500">{{ row.lastError }}</div>
                      }
                      @if (row.suppressionReason) {
                        <div class="mt-1 font-mono text-[10px] text-amber-500">{{ row.suppressionReason }}</div>
                      }
                    </td>
                    <td z-table-cell data-label="Tries" class="px-4 py-3 font-mono tabular-nums text-muted-foreground">
                      {{ row.attemptCount }}
                    </td>
                    <td z-table-cell data-label="Actions" class="whitespace-nowrap px-4 py-3 text-right">
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          z-button
                          type="button"
                          zType="ghost"
                          zSize="xs"
                          zTooltip="View rendered Email, Slack Block Kit, or Webhook JSON payload"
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
                            zTooltip="Re-send this delivery now"
                            [disabled]="retryingId() === row.id"
                            (click)="retryDelivery(row)"
                          >
                            <ng-icon
                              name="lucideRotateCcw"
                              class="size-3"
                              [class.animate-spin]="retryingId() === row.id"
                            />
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
    }

    <!-- Zard UI Dialog: Delivery Payload Inspector -->
    <z-dialog
      [(zVisible)]="previewDrawerOpen"
      class="flex max-h-[90dvh] flex-col sm:max-w-xl"
    >
      <z-dialog-header>
        <z-dialog-title>Delivery Payload</z-dialog-title>
        <z-dialog-description>{{ previewSubtitle() }}</z-dialog-description>
      </z-dialog-header>

      <div class="scrollbar-thin -mx-4 flex-1 overflow-y-auto px-4 py-1">
        <app-notification-preview [rendered]="inspectedDelivery()?.renderedPayload ?? null" />
      </div>

      <z-dialog-footer>
        <button z-button type="button" zType="outline" zSize="sm" z-dialog-close>
          Close
        </button>
      </z-dialog-footer>
    </z-dialog>
  `,
})
export class AdminViewComponent {
  protected readonly state = inject(AppStateService);
  private readonly api = inject(AlertApiService);

  protected readonly pollingSource = signal<LiveSourceKey | 'all' | null>(null);
  protected readonly simulatingId = signal<string | null>(null);
  protected readonly retryingId = signal<string | null>(null);
  protected readonly retryingAll = signal(false);
  protected readonly showCustomSim = signal(false);
  protected readonly previewDrawerOpen = signal(false);

  protected readonly statusFilter = signal('all');
  protected readonly channelFilter = signal('all');
  protected readonly auditSearch = signal('');
  protected readonly inspectedDelivery = signal<DeliveryRecord | null>(null);

  protected readonly String = String;
  protected readonly formatCat = formatCategoryLabel;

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
    const q = this.auditSearch().trim().toLowerCase();
    return this.state.adminDeliveries().filter((row) => {
      if (st !== 'all' && row.status !== st) return false;
      if (ch !== 'all' && row.channelType !== ch) return false;
      if (!q) return true;
      return (
        (row.eventTitle ?? '').toLowerCase().includes(q) ||
        (row.ruleName ?? '').toLowerCase().includes(q) ||
        (row.channelLabel ?? '').toLowerCase().includes(q) ||
        (row.lastError ?? '').toLowerCase().includes(q) ||
        (row.suppressionReason ?? '').toLowerCase().includes(q)
      );
    });
  });

  protected readonly previewSubtitle = computed(() => {
    const item = this.inspectedDelivery();
    if (!item) return '';
    return `${item.channelType} · ${item.status} · attempt #${item.attemptCount}`;
  });

  protected readonly asSingle = extractSingleSelectValue;

  protected onCustomCategoryChange(val: string | string[]): void {
    this.patchCustom({ category: extractSingleSelectValue<EventCategory>(val) });
  }

  protected onCustomSeverityChange(val: string | string[]): void {
    this.patchCustom({ severity: extractSingleSelectValue<EventSeverity>(val) });
  }

  protected patchCustom(partial: Partial<{
    category: EventCategory;
    severity: EventSeverity;
    title: string;
    summary: string;
  }>): void {
    this.customEvent.update((prev) => ({ ...prev, ...partial }));
  }

  protected async pollSingleSource(source: LiveSourceKey): Promise<void> {
    this.pollingSource.set(source);
    try {
      const res = await firstValueFrom(this.api.pollSource(source));
      await this.state.refreshAll();
      this.state.notify(
        'success',
        `${source}: ${res.run.fetchedCount} fetched, +${res.run.insertedCount} new, ${res.deliveriesTriggered} alerts.`,
      );
    } catch {
      this.state.notify('error', `Polling ${source} failed.`);
    } finally {
      this.pollingSource.set(null);
    }
  }

  protected async pollAllNow(): Promise<void> {
    this.pollingSource.set('all');
    try {
      const res = await firstValueFrom(this.api.pollAllSources());
      await this.state.refreshAll();
      this.state.notify(
        'success',
        `Polled ${res.results.length} live feeds: +${res.totalInserted} new events, ${res.totalDeliveries} alerts triggered.`,
      );
    } catch {
      this.state.notify('error', 'Live feed polling failed.');
    } finally {
      this.pollingSource.set(null);
    }
  }

  protected async toggleAutoPoll(enabled: boolean): Promise<void> {
    const interval = this.state.adminOverview()?.autoPoll.intervalSeconds ?? 120;
    try {
      await firstValueFrom(this.api.updateAutoPoll({ enabled, intervalSeconds: interval }));
      await this.state.refreshAll();
      this.state.notify(
        'info',
        enabled ? `Auto-polling enabled (every ${interval}s).` : 'Scheduled auto-polling paused.',
      );
    } catch {
      this.state.notify('error', 'Failed to update auto-poll setting.');
    }
  }

  protected async changeAutoPollInterval(raw: string | string[]): Promise<void> {
    const sec = Number(extractSingleSelectValue(raw, '120'));
    const enabled = this.state.adminOverview()?.autoPoll.enabled ?? false;
    try {
      await firstValueFrom(this.api.updateAutoPoll({ enabled, intervalSeconds: sec }));
      await this.state.refreshAll();
      this.state.notify('info', `Auto-poll interval set to ${sec}s.`);
    } catch {
      this.state.notify('error', 'Failed to update polling interval.');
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

  protected async toggleUserRule(rule: AlertRule, isActive: boolean): Promise<void> {
    try {
      await firstValueFrom(this.api.toggleAdminRule(rule.id, isActive));
      await this.state.refreshAll();
      this.state.notify(
        'info',
        `Admin ${isActive ? 'enabled' : 'paused'} "${rule.name}".`,
      );
    } catch {
      this.state.notify('error', 'Failed to toggle subscriber rule.');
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

  protected async retryAllFailed(): Promise<void> {
    this.retryingAll.set(true);
    try {
      const res = await firstValueFrom(this.api.retryAllFailed());
      await this.state.refreshAll();
      this.state.notify(
        res.failed === 0 ? 'success' : 'info',
        `Bulk retry complete: ${res.succeeded}/${res.attempted} succeeded${res.failed > 0 ? `, ${res.failed} still failed` : ''}.`,
      );
    } catch {
      this.state.notify('error', 'Bulk retry failed.');
    } finally {
      this.retryingAll.set(false);
    }
  }

  protected exportAuditCsv(): void {
    const rows = this.filteredDeliveries();
    const escape = (v: string | number | null | undefined) => {
      const raw = String(v ?? '');
      // Neutralize spreadsheet formula injection (CSV cells starting with =, +, -, @, tab, or CR)
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = ['CreatedAt', 'Event', 'Rule', 'ChannelType', 'ChannelLabel', 'Status', 'Attempts', 'ErrorOrSuppression'];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.createdAt,
          r.eventTitle ?? r.eventId,
          r.ruleName ?? r.ruleId,
          r.channelType,
          r.channelLabel ?? '',
          r.status,
          r.attemptCount,
          r.lastError ?? r.suppressionReason ?? '',
        ]
          .map(escape)
          .join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worldpulse-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.state.notify('info', `Exported ${rows.length} audit row(s) to CSV.`);
  }

  protected openPayloadPreview(row: DeliveryRecord): void {
    this.inspectedDelivery.set(row);
    this.previewDrawerOpen.set(true);
  }
}
