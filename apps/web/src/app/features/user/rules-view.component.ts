import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBell,
  lucideCopy,
  lucideFlaskConical,
  lucideHash,
  lucideMail,
  lucidePencil,
  lucidePlus,
  lucideRefreshCw,
  lucideSearch,
  lucideSparkles,
  lucideWebhook,
} from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import {
  EVENT_SEVERITIES,
  type AlertRule,
  type CreateAlertRuleDto,
  type EventSeverity,
  type MetricField,
  type RuleCategory,
  type RulePreviewResponse,
} from '@world-alert/shared';
import { AlertApiService } from '@/core/services/alert-api.service';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardAlertComponent } from '@/shared/components/alert';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardCheckboxComponent } from '@/shared/components/checkbox';
import { ZardDialogImports } from '@/shared/components/dialog';
import { ZardEmptyComponent } from '@/shared/components/empty';
import { ZardInputComponent } from '@/shared/components/input';
import { ZardInputGroupImports } from '@/shared/components/input-group';
import { ZardSelectImports } from '@/shared/components/select';
import { ZardSkeletonComponent } from '@/shared/components/skeleton';
import { ZardSwitchComponent } from '@/shared/components/switch';
import { ZardTooltipImports } from '@/shared/components/tooltip';
import { AppBadgeComponent } from '@/shared/ui/app-badge.component';
import { AppConfirmDeleteComponent } from '@/shared/ui/confirm-delete.component';
import { AppSegmentedControlComponent } from '@/shared/ui/segmented-control.component';
import { SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';
import { AppViewSkeletonComponent } from '@/shared/ui/view-skeleton.component';
import {
  CATEGORY_FILTER_OPTIONS,
  extractSingleSelectValue,
  formatCategoryLabel,
  getChannelIcon,
  severityAccentBarClass,
} from '@/shared/ui/ui-helpers';

@Component({
  selector: 'app-rules-view',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    NgIcon,
    ZardButtonComponent,
    ZardCheckboxComponent,
    ZardDialogImports,
    ZardInputComponent,
    ZardInputGroupImports,
    ZardSelectImports,
    ZardSkeletonComponent,
    ZardSwitchComponent,
    ZardTooltipImports,
    ZardAlertComponent,
    ZardEmptyComponent,
    AppBadgeComponent,
    AppConfirmDeleteComponent,
    AppSegmentedControlComponent,
    AppViewSkeletonComponent,
    SeverityBadgeComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideBell,
      lucideCopy,
      lucideFlaskConical,
      lucideHash,
      lucideMail,
      lucidePencil,
      lucidePlus,
      lucideRefreshCw,
      lucideSearch,
      lucideSparkles,
      lucideWebhook,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!state.initialized()) {
      <app-view-skeleton variant="rules" />
    } @else {
      <div class="space-y-5">
      <!-- Compact Header Row -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-lg font-semibold tracking-tight text-foreground">Alert Rules</h2>
          <p class="text-xs text-muted-foreground">
            Route breaking news, market swings, and natural disasters to your connected destinations.
          </p>
        </div>
        <button z-button type="button" zSize="sm" (click)="openCreateDrawer()">
          <ng-icon name="lucidePlus" />
          New Rule
        </button>
      </div>

      @if (state.disabledChannelTypes().length > 0) {
        <z-alert
          zType="destructive"
          zTitle="Global Delivery Hold Active"
          [zDescription]="disabledChannelsBanner()"
        />
      }

      <!-- Unified Search (Zard InputGroup) & Segmented Category Filter -->
      <search class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div class="w-full sm:max-w-sm">
          <z-input-group class="bg-card">
            <z-input-group-addon>
              <ng-icon name="lucideSearch" class="size-3.5 text-muted-foreground" />
            </z-input-group-addon>
            <input
              z-input
              id="rules-search-input"
              name="rulesSearch"
              type="search"
              aria-label="Filter alert rules"
              placeholder="Filter by rule name or keyword..."
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
            />
          </z-input-group>
        </div>

        <app-segmented-control
          [options]="categoryFilterOptions"
          [value]="categoryFilter()"
          ariaLabel="Filter by category"
          (valueChange)="categoryFilter.set($event)"
        />
      </search>

      <!-- Structured Hairline List -->
      @if (filteredRules().length === 0) {
        <div class="rounded-lg border border-border bg-card p-10">
          <z-empty
            zIcon="lucideBell"
            zTitle="No alert rules found"
            zDescription="Create a rule to monitor breaking news, market volatility, or seismic events."
          >
            <div class="mt-4">
              <button z-button type="button" zSize="sm" (click)="openCreateDrawer()">
                <ng-icon name="lucidePlus" />
                Create alert rule
              </button>
            </div>
          </z-empty>
        </div>
      } @else {
        <div class="overflow-hidden rounded-lg border border-border bg-card divide-y divide-border">
          @for (rule of filteredRules(); track rule.id) {
            <div
              class="group relative flex min-h-[70px] flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-subtle/80 dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between"
              [class.opacity-60]="!rule.isActive"
            >
              <span
                class="absolute inset-y-2 left-0 w-[3px] rounded-r-full"
                [class]="rule.isActive ? accentBar(rule.minSeverity) : 'bg-muted-foreground/30'"
                aria-hidden="true"
              ></span>

              <div class="min-w-0 flex-1 space-y-1.5 pl-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    (click)="openEditDrawer(rule)"
                    class="truncate text-left text-sm font-medium text-foreground hover:text-sky-500 transition-colors"
                  >
                    {{ rule.name }}
                  </button>
                  <app-severity-badge [severity]="rule.minSeverity" />
                  @if (!rule.isActive) {
                    <app-badge tone="neutral">Paused</app-badge>
                  }
                </div>

                <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-muted-foreground">
                  <span>{{ formatCat(rule.category) }}</span>
                  @if (rule.metricField && rule.metricMinValue !== null) {
                    <span class="text-border">·</span>
                    <span class="text-sky-600 dark:text-sky-400">
                      {{
                        rule.metricField === 'percentChange'
                          ? '|%chg| ≥ ' + rule.metricMinValue + '%'
                          : 'mag ≥ ' + rule.metricMinValue
                      }}
                    </span>
                  }
                  <span class="text-border">·</span>
                  <span class="tabular-nums">{{ rule.cooldownMinutes }}m cooldown</span>
                  @if (rule.regionFilter) {
                    <span class="text-border">·</span>
                    <span class="text-emerald-600 dark:text-emerald-400">
                      region: {{ rule.regionFilter }}
                    </span>
                  }
                  @if (rule.keywords.length > 0) {
                    <span class="text-border">·</span>
                    <span class="truncate text-foreground/80">
                      kw: {{ rule.keywords.join(', ') }}
                    </span>
                  }
                </div>
              </div>

              <div class="flex shrink-0 items-center justify-between gap-4 pl-1.5 sm:justify-end sm:pl-0">
                <div class="flex items-center gap-1.5">
                  @for (ch of resolveRuleChannels(rule); track ch.id) {
                    <span
                      [zTooltip]="ch.label + ' (' + ch.channelType + ')' + (isChannelTypeGloballyDisabled(ch.channelType) ? ' — Globally Disabled' : '')"
                      class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium"
                      [class]="
                        isChannelTypeGloballyDisabled(ch.channelType)
                          ? 'border-rose-500/30 bg-rose-500/10 text-rose-500 line-through'
                          : 'border-border bg-surface-subtle text-muted-foreground'
                      "
                    >
                      <ng-icon [name]="channelIcon(ch.channelType)" class="size-3" />
                      <span class="hidden xl:inline max-w-24 truncate">{{ ch.channelType }}</span>
                    </span>
                  }
                  @if (resolveRuleChannels(rule).length === 0) {
                    <span class="text-[11px] text-amber-500">No channels</span>
                  }
                </div>

                <span class="hidden font-mono text-[11px] tabular-nums text-muted-foreground md:inline">
                  {{ rule.updatedAt | date: 'MMM d, HH:mm' }}
                </span>

                <div class="flex items-center gap-2">
                  <span [zTooltip]="rule.isActive ? 'Pause this alert rule' : 'Activate this alert rule'">
                    <z-switch
                      [zId]="'rule-toggle-' + rule.id"
                      [zChecked]="rule.isActive"
                      (zCheckedChange)="toggleRuleActive(rule, $event)"
                    >
                      <span class="sr-only">Toggle {{ rule.name }}</span>
                    </z-switch>
                  </span>

                  <button
                    z-button
                    type="button"
                    zType="ghost"
                    zSize="icon-sm"
                    [attr.aria-label]="'Duplicate ' + rule.name"
                    zTooltip="Duplicate rule"
                    (click)="openCloneDrawer(rule)"
                    class="text-muted-foreground hover:text-foreground"
                  >
                    <ng-icon name="lucideCopy" class="size-3.5" />
                  </button>

                  <button
                    z-button
                    type="button"
                    zType="ghost"
                    zSize="icon-sm"
                    [attr.aria-label]="'Edit ' + rule.name"
                    zTooltip="Edit rule"
                    (click)="openEditDrawer(rule)"
                    class="text-muted-foreground hover:text-foreground"
                  >
                    <ng-icon name="lucidePencil" class="size-3.5" />
                  </button>

                  <app-confirm-delete
                    [ariaLabel]="'Delete ' + rule.name"
                    (confirmed)="deleteRule(rule)"
                  />
                </div>
              </div>
            </div>
          }
        </div>
      }
      </div>
    }

    <!-- Zard UI Dialog: Alert Rule Builder -->
    <z-dialog
      [(zVisible)]="drawerOpen"
      (zAfterClose)="formError.set(null)"
      class="flex max-h-[90dvh] flex-col sm:max-w-2xl"
    >
      <z-dialog-header>
        <z-dialog-title>{{ editingRuleId() ? 'Edit Alert Rule' : 'New Alert Rule' }}</z-dialog-title>
        <z-dialog-description>
          Conditions are automatically evaluated against recent events below.
        </z-dialog-description>
      </z-dialog-header>

      <div class="scrollbar-thin -mx-4 flex-1 overflow-y-auto px-4 py-1">
        <form
          id="rule-builder-form"
          class="space-y-5"
          (ngSubmit)="saveRule()"
        >
        @if (formError()) {
          <z-alert zType="destructive" zTitle="Validation Error" [zDescription]="formError()!" />
        }

        <!-- 1-Click Quick-Start Rule Templates (New Rule only) -->
        @if (!editingRuleId()) {
          <div class="space-y-1.5">
            <div class="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <ng-icon name="lucideSparkles" class="size-3 text-sky-500" />
              <span>Quick Templates</span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              @for (tpl of ruleTemplates; track tpl.label) {
                <button
                  z-button
                  type="button"
                  zType="outline"
                  zSize="xs"
                  (click)="applyTemplate(tpl)"
                >
                  {{ tpl.label }}
                </button>
              }
            </div>
          </div>
        }

        <!-- Natural-Language Rule Formula Banner -->
        <div class="rounded-lg border border-border bg-surface-subtle px-4 py-3 font-mono text-xs leading-relaxed text-foreground">
          <span class="text-muted-foreground">WHEN</span>
          <span class="mx-1.5 rounded bg-secondary px-1.5 py-0.5 font-semibold text-foreground">
            {{ formatCat(draft().category) }}
          </span>
          <span class="text-muted-foreground">IS</span>
          <span class="mx-1.5 rounded bg-secondary px-1.5 py-0.5 font-semibold uppercase text-sky-600 dark:text-sky-400">
            ≥ {{ draft().minSeverity }}
          </span>
          @if (draft().regionFilter) {
            <span class="text-muted-foreground">IN</span>
            <span class="mx-1.5 rounded bg-secondary px-1.5 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
              {{ draft().regionFilter }}
            </span>
          }
          @if (draft().metricField && draft().metricMinValue !== null) {
            <span class="text-muted-foreground">AND</span>
            <span class="mx-1.5 rounded bg-secondary px-1.5 py-0.5 font-semibold text-foreground">
              {{
                draft().metricField === 'percentChange'
                  ? '|%chg| ≥ ' + draft().metricMinValue + '%'
                  : 'mag ≥ ' + draft().metricMinValue
              }}
            </span>
          }
          <span class="text-muted-foreground">→ NOTIFY</span>
          <span class="mx-1.5 font-semibold tabular-nums text-foreground">
            {{ draft().channelIds.length }} destination(s)
          </span>
          <span class="text-muted-foreground">· {{ draft().cooldownMinutes }}m cooldown</span>
        </div>

        <!-- Rule Name (Zard Input) -->
        <div class="space-y-1.5">
          <label for="rule-name" class="block text-xs font-medium text-foreground">
            Rule Name <span class="text-rose-500" aria-hidden="true">*</span>
          </label>
          <input
            z-input
            id="rule-name"
            name="ruleName"
            type="text"
            required
            placeholder="e.g. Pacific M5.0+ Earthquakes or Tech Volatility"
            [value]="draft().name"
            (input)="patchDraft({ name: $any($event.target).value })"
          />
        </div>

        <!-- Category + Severity Grid -->
        <div class="grid gap-4 sm:grid-cols-2">
          <fieldset class="space-y-2">
            <legend class="text-xs font-medium text-foreground">Category</legend>
            <div class="grid grid-cols-2 gap-1.5">
              @for (cat of categoryFilterOptions; track cat.value) {
                <label
                  class="flex cursor-pointer items-center justify-center rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors"
                  [class]="
                    draft().category === cat.value
                      ? 'border-sky-500/50 bg-sky-500/10 text-sky-600 dark:text-sky-400'
                      : 'border-border bg-background text-muted-foreground hover:border-sky-500/40 hover:bg-accent/50 hover:text-foreground dark:hover:bg-white/[0.05]'
                  "
                >
                  <input
                    type="radio"
                    name="ruleCategory"
                    class="sr-only"
                    [value]="cat.value"
                    [checked]="draft().category === cat.value"
                    (change)="onCategorySelect(cat.value)"
                  />
                  <span>{{ cat.shortLabel }}</span>
                </label>
              }
            </div>
          </fieldset>

          <fieldset class="space-y-2">
            <legend class="text-xs font-medium text-foreground">Minimum Severity</legend>
            <div class="grid grid-cols-4 gap-1.5">
              @for (sev of severityOptions; track sev) {
                <label
                  class="flex cursor-pointer items-center justify-center rounded-md border px-2 py-1.5 font-mono text-[11px] font-semibold uppercase transition-colors"
                  [class]="
                    draft().minSeverity === sev
                      ? 'border-sky-500/50 bg-sky-500/10 text-sky-600 dark:text-sky-400'
                      : 'border-border bg-background text-muted-foreground hover:border-sky-500/40 hover:bg-accent/50 hover:text-foreground dark:hover:bg-white/[0.05]'
                  "
                >
                  <input
                    type="radio"
                    name="ruleSeverity"
                    class="sr-only"
                    [value]="sev"
                    [checked]="draft().minSeverity === sev"
                    (change)="patchDraft({ minSeverity: sev }, true)"
                  />
                  <span>{{ sev }}</span>
                </label>
              }
            </div>
          </fieldset>
        </div>

        <!-- Region Filter (Zard Input) -->
        <div class="space-y-1.5">
          <label for="region-filter" class="block text-xs font-medium text-foreground">
            Region / Location Filter <span class="font-normal text-muted-foreground">(optional · e.g. Japan, Europe, EMEA, Pacific)</span>
          </label>
          <input
            z-input
            id="region-filter"
            name="regionFilter"
            type="text"
            placeholder="Leave empty for worldwide events"
            [value]="draft().regionFilter ?? ''"
            (input)="patchDraft({ regionFilter: $any($event.target).value || null }, true)"
          />
        </div>

        <!-- Keywords (Zard Input + Button) -->
        <div class="space-y-1.5">
          <label for="keyword-input" class="block text-xs font-medium text-foreground">
            Keywords <span class="font-normal text-muted-foreground">(optional · matches any)</span>
          </label>
          <div class="flex items-center gap-2">
            <input
              z-input
              id="keyword-input"
              name="keywordInput"
              type="text"
              placeholder="e.g. tsunami, NVDA, outage — press Enter"
              [value]="keywordInput()"
              (input)="keywordInput.set($any($event.target).value)"
              (keydown)="onKeywordKeydown($event)"
              class="flex-1"
            />
            <button z-button type="button" zType="outline" (click)="addKeyword()">
              Add
            </button>
          </div>
          @if (draft().keywords.length > 0) {
            <div class="flex flex-wrap gap-1.5 pt-1">
              @for (kw of draft().keywords; track kw) {
                <span class="inline-flex h-5 items-center gap-1 rounded-md border border-border bg-secondary px-2 font-mono text-[11px] leading-none text-foreground">
                  {{ kw }}
                  <button
                    type="button"
                    [attr.aria-label]="'Remove keyword ' + kw"
                    (click)="removeKeyword(kw)"
                    class="text-muted-foreground hover:text-foreground"
                  >
                    ×
                  </button>
                </span>
              }
            </div>
          }
        </div>

        <!-- Metric Threshold (Zard Select + Zard Input) & Cooldown -->
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="space-y-1.5">
            <span id="metric-field-label" class="block text-xs font-medium text-foreground">Metric Filter</span>
            <z-select
              id="metric-field"
              aria-labelledby="metric-field-label"
              class="w-full"
              [zValue]="draft().metricField ?? 'none'"
              zPlaceholder="None"
              (zSelectionChange)="onMetricFieldChange($event)"
            >
              <z-select-item zValue="none">None</z-select-item>
              <z-select-item zValue="magnitude">Magnitude (Quake)</z-select-item>
              <z-select-item zValue="percentChange">|% Change| (Market)</z-select-item>
            </z-select>
          </div>

          <div class="space-y-1.5">
            <label for="metric-min" class="block text-xs font-medium text-foreground">Min Threshold</label>
            <input
              z-input
              id="metric-min"
              name="metricMinValue"
              type="number"
              step="0.1"
              [disabled]="!draft().metricField"
              [value]="draft().metricMinValue ?? ''"
              (input)="onMetricValueChange($any($event.target).value)"
              placeholder="5.0"
              class="font-mono"
            />
          </div>

          <div class="space-y-1.5">
            <label
              for="cooldown-min"
              zTooltip="Minimum wait time between alerts for the same rule & channel to prevent alert fatigue"
              class="inline-block text-xs font-medium text-foreground underline decoration-dotted decoration-muted-foreground/60 underline-offset-4"
            >
              Cooldown (min)
            </label>
            <input
              z-input
              id="cooldown-min"
              name="cooldownMinutes"
              type="number"
              min="0"
              max="1440"
              [value]="draft().cooldownMinutes"
              (input)="patchDraft({ cooldownMinutes: +$any($event.target).value || 0 })"
              class="font-mono"
            />
          </div>
        </div>

        <!-- Target Destinations (Zard Checkbox) -->
        <fieldset class="space-y-2">
          <legend class="text-xs font-medium text-foreground">
            Delivery Destinations <span class="text-rose-500" aria-hidden="true">*</span>
          </legend>
          @if (state.channels().length === 0) {
            <p class="text-xs text-amber-500">
              No channels configured yet. Add a destination in Channels first.
            </p>
          } @else {
            <div class="divide-y divide-border overflow-hidden rounded-lg border border-border">
              @for (ch of state.channels(); track ch.id) {
                <div class="flex items-center justify-between gap-3 bg-background px-3 py-2.5 text-xs transition-colors hover:bg-accent/50 dark:hover:bg-white/[0.05]">
                  <z-checkbox
                    [zId]="'rule-ch-' + ch.id"
                    [ngModel]="draft().channelIds.includes(ch.id)"
                    (ngModelChange)="setChannelSelected(ch.id, $event)"
                    [ngModelOptions]="{ standalone: true }"
                    class="min-w-0 flex-1"
                  >
                    <span class="inline-flex items-center gap-2 min-w-0">
                      <ng-icon [name]="channelIcon(ch.channelType)" class="size-3.5 shrink-0 text-muted-foreground" />
                      <span class="truncate font-medium text-foreground">{{ ch.label }}</span>
                      <app-badge tone="neutral">{{ ch.channelType }}</app-badge>
                    </span>
                  </z-checkbox>
                  @if (!ch.isActive) {
                    <app-badge tone="neutral">Paused</app-badge>
                  }
                </div>
              }
            </div>
          }
        </fieldset>

        <!-- Auto-Updating Live Dry-Run Match Preview -->
        <div class="rounded-lg border border-border bg-surface-subtle p-4 space-y-3">
          <div class="flex h-6 items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <ng-icon name="lucideFlaskConical" class="size-3.5 text-sky-500" />
              <span class="text-xs font-semibold text-foreground">Live Dry-Run Preview</span>
              @if (previewResult(); as preview) {
                <app-badge tone="neutral">
                  {{ preview.matchedCount }} / {{ preview.evaluatedCount }} matched
                </app-badge>
              } @else if (previewLoading()) {
                <z-skeleton class="h-5 w-24" />
              }
            </div>
            <button
              z-button
              type="button"
              zType="ghost"
              zSize="icon-xs"
              aria-label="Re-evaluate dry-run preview"
              zTooltip="Re-evaluate dry-run preview"
              [disabled]="previewLoading()"
              (click)="runDryRunPreview()"
            >
              <ng-icon
                name="lucideRefreshCw"
                class="size-3"
                [class.animate-spin]="previewLoading()"
              />
            </button>
          </div>

          <div
            class="min-h-[136px] transition-opacity"
            [class.opacity-60]="previewLoading() && previewResult() !== null"
          >
            @if (previewResult(); as preview) {
              @if (preview.matches.length === 0) {
                <p class="text-xs text-muted-foreground">
                  0 recent events match these criteria. Lower severity, remove a keyword, or simulate an event in Admin Console.
                </p>
              } @else {
                <ul class="scrollbar-thin space-y-2 max-h-52 overflow-y-auto pr-1">
                  @for (item of preview.matches; track item.event.id) {
                    <li class="rounded-md border border-border bg-card p-2.5 space-y-1.5">
                      <div class="flex items-start justify-between gap-2">
                        <span class="text-xs font-medium text-foreground leading-snug">
                          {{ item.event.title }}
                        </span>
                        <app-severity-badge [severity]="item.event.severity" />
                      </div>
                      <div class="flex flex-wrap gap-1.5">
                        @for (reason of item.reasons; track reason) {
                          <span class="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                            ✓ {{ reason }}
                          </span>
                        }
                      </div>
                    </li>
                  }
                </ul>
              }
            } @else if (previewLoading()) {
              <div role="status" aria-label="Evaluating matching events" class="space-y-2">
                <div class="space-y-2 rounded-md border border-border bg-card p-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <z-skeleton class="h-3.5 w-3/4" />
                    <z-skeleton class="h-5 w-14" />
                  </div>
                  <div class="flex gap-1.5">
                    <z-skeleton class="h-4 w-24" />
                    <z-skeleton class="h-4 w-28" />
                  </div>
                </div>
                <div class="space-y-2 rounded-md border border-border bg-card p-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <z-skeleton class="h-3.5 w-2/3" />
                    <z-skeleton class="h-5 w-14" />
                  </div>
                  <div class="flex gap-1.5">
                    <z-skeleton class="h-4 w-28" />
                    <z-skeleton class="h-4 w-20" />
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
        </form>
      </div>

      <z-dialog-footer class="sm:items-center sm:justify-between">
        <span class="text-[11px] text-muted-foreground">
          Dry-run sends no notifications.
        </span>
        <div class="flex items-center justify-end gap-2">
          <button z-button type="button" zType="outline" zSize="sm" z-dialog-close>
            Cancel
          </button>
          <button
            z-button
            type="submit"
            form="rule-builder-form"
            zSize="sm"
            [zLoading]="saving()"
          >
            {{ editingRuleId() ? 'Save Changes' : 'Create Rule' }}
          </button>
        </div>
      </z-dialog-footer>
    </z-dialog>
  `,
})
export class RulesViewComponent implements OnDestroy {
  protected readonly state = inject(AppStateService);
  private readonly api = inject(AlertApiService);

  private previewTimer: ReturnType<typeof setTimeout> | null = null;
  private previewSeq = 0;

  protected readonly drawerOpen = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly categoryFilter = signal<RuleCategory>('all');
  protected readonly editingRuleId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly keywordInput = signal('');
  protected readonly previewLoading = signal(false);
  protected readonly previewResult = signal<RulePreviewResponse | null>(null);

  protected readonly draft = signal<Required<CreateAlertRuleDto>>(this.emptyDraft());
  protected readonly categoryFilterOptions = CATEGORY_FILTER_OPTIONS;
  protected readonly severityOptions: readonly EventSeverity[] = EVENT_SEVERITIES;

  protected readonly ruleTemplates: ReadonlyArray<{
    label: string;
    patch: Partial<Required<CreateAlertRuleDto>>;
  }> = [
    {
      label: 'Pacific M5.5+ Tsunami Watch',
      patch: {
        name: 'Pacific M5.5+ Tsunami Watch',
        category: 'natural_disaster',
        minSeverity: 'high',
        regionFilter: 'Pacific',
        keywords: ['tsunami', 'earthquake'],
        metricField: 'magnitude',
        metricMinValue: 5.5,
        cooldownMinutes: 15,
      },
    },
    {
      label: 'Market Crash ±5%',
      patch: {
        name: 'Major Market Swing (±5%+)',
        category: 'market_movement',
        minSeverity: 'high',
        regionFilter: null,
        keywords: ['BTC', 'ETH', 'NVDA', 'S&P'],
        metricField: 'percentChange',
        metricMinValue: 5.0,
        cooldownMinutes: 20,
      },
    },
    {
      label: 'Critical Global Outage',
      patch: {
        name: 'Critical Global Infra Outage',
        category: 'breaking_news',
        minSeverity: 'critical',
        regionFilter: null,
        keywords: ['outage', 'blackout', 'emergency', 'cyber'],
        metricField: null,
        metricMinValue: null,
        cooldownMinutes: 10,
      },
    },
  ];

  protected readonly filteredRules = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.categoryFilter();
    return this.state.rules().filter((rule) => {
      if (cat !== 'all' && rule.category !== cat) return false;
      if (!q) return true;
      return (
        rule.name.toLowerCase().includes(q) ||
        (rule.regionFilter ?? '').toLowerCase().includes(q) ||
        rule.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  });

  protected readonly disabledChannelsBanner = computed(() => {
    const names = this.state.disabledChannelTypes().map((c) => c.displayName).join(', ');
    return `${names} delivery is currently paused via Admin Kill Switch. Matched events are logged as suppressed.`;
  });

  ngOnDestroy(): void {
    if (this.previewTimer) clearTimeout(this.previewTimer);
  }

  protected readonly formatCat = formatCategoryLabel;
  protected readonly accentBar = severityAccentBarClass;
  protected readonly channelIcon = getChannelIcon;

  private readonly channelMap = computed(
    () => new Map(this.state.channels().map((c) => [c.id, c])),
  );

  protected resolveRuleChannels(rule: AlertRule) {
    const map = this.channelMap();
    return rule.channelIds
      .map((id) => map.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }

  protected isChannelTypeGloballyDisabled(type: string): boolean {
    const ct = this.state.channelTypes().find((c) => c.type === type);
    return ct ? !ct.globallyEnabled : false;
  }

  protected openCreateDrawer(): void {
    this.editingRuleId.set(null);
    this.formError.set(null);
    this.previewResult.set(null);
    this.keywordInput.set('');
    const defaultChannels = this.state.channels().slice(0, 2).map((c) => c.id);
    this.draft.set({ ...this.emptyDraft(), channelIds: defaultChannels });
    this.drawerOpen.set(true);
    void this.runDryRunPreview();
  }

  protected openEditDrawer(rule: AlertRule): void {
    this.editingRuleId.set(rule.id);
    this.formError.set(null);
    this.previewResult.set(null);
    this.keywordInput.set('');
    this.draft.set({
      name: rule.name,
      category: rule.category,
      minSeverity: rule.minSeverity,
      keywords: [...rule.keywords],
      regionFilter: rule.regionFilter ?? null,
      metricField: rule.metricField,
      metricMinValue: rule.metricMinValue,
      cooldownMinutes: rule.cooldownMinutes,
      channelIds: [...rule.channelIds],
      isActive: rule.isActive,
    });
    this.drawerOpen.set(true);
    void this.runDryRunPreview();
  }

  protected openCloneDrawer(rule: AlertRule): void {
    this.editingRuleId.set(null);
    this.formError.set(null);
    this.previewResult.set(null);
    this.keywordInput.set('');
    this.draft.set({
      name: `${rule.name} (Copy)`,
      category: rule.category,
      minSeverity: rule.minSeverity,
      keywords: [...rule.keywords],
      regionFilter: rule.regionFilter ?? null,
      metricField: rule.metricField,
      metricMinValue: rule.metricMinValue,
      cooldownMinutes: rule.cooldownMinutes,
      channelIds: [...rule.channelIds],
      isActive: true,
    });
    this.drawerOpen.set(true);
    void this.runDryRunPreview();
  }

  protected applyTemplate(tpl: { label: string; patch: Partial<Required<CreateAlertRuleDto>> }): void {
    this.patchDraft(tpl.patch, true);
  }

  protected closeDrawer(): void {
    if (this.previewTimer) {
      clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
    this.previewSeq += 1;
    this.drawerOpen.set(false);
    this.formError.set(null);
  }

  protected patchDraft(partial: Partial<Required<CreateAlertRuleDto>>, triggerPreview = false): void {
    this.draft.update((prev) => ({ ...prev, ...partial }));
    if (triggerPreview) {
      this.scheduleLivePreview();
    }
  }

  protected onCategorySelect(category: RuleCategory): void {
    const nextMetric: MetricField | null =
      category === 'natural_disaster'
        ? 'magnitude'
        : category === 'market_movement'
          ? 'percentChange'
          : null;
    this.patchDraft(
      {
        category,
        metricField: nextMetric,
        metricMinValue: nextMetric === 'magnitude' ? 5.0 : nextMetric === 'percentChange' ? 4.0 : null,
      },
      true,
    );
  }

  protected onMetricFieldChange(rawVal: string | string[]): void {
    const raw = extractSingleSelectValue(rawVal, 'none');
    const field = raw === 'magnitude' || raw === 'percentChange' ? raw : null;
    this.patchDraft(
      {
        metricField: field,
        metricMinValue: field
          ? (this.draft().metricMinValue ?? (field === 'magnitude' ? 5.0 : 4.0))
          : null,
      },
      true,
    );
  }

  protected onMetricValueChange(raw: string): void {
    const num = raw === '' ? null : Number(raw);
    this.patchDraft({ metricMinValue: num !== null && !Number.isNaN(num) ? num : null }, true);
  }

  protected onKeywordKeydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.addKeyword();
    }
  }

  protected addKeyword(): void {
    const value = this.keywordInput().trim().replace(/,$/, '');
    if (!value) return;
    const current = this.draft().keywords;
    if (!current.some((k) => k.toLowerCase() === value.toLowerCase())) {
      this.patchDraft({ keywords: [...current, value] }, true);
    }
    this.keywordInput.set('');
  }

  protected removeKeyword(keyword: string): void {
    this.patchDraft(
      { keywords: this.draft().keywords.filter((k) => k !== keyword) },
      true,
    );
  }

  protected setChannelSelected(channelId: string, selected: boolean): void {
    const existing = this.draft().channelIds;
    const next = selected
      ? Array.from(new Set([...existing, channelId]))
      : existing.filter((id) => id !== channelId);
    this.patchDraft({ channelIds: next });
  }

  private scheduleLivePreview(): void {
    if (this.previewTimer) clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => {
      void this.runDryRunPreview();
    }, 200);
  }

  protected async runDryRunPreview(): Promise<void> {
    const seq = ++this.previewSeq;
    this.previewLoading.set(true);
    try {
      const d = this.draft();
      const res = await firstValueFrom(
        this.api.previewRule({
          category: d.category,
          minSeverity: d.minSeverity,
          keywords: d.keywords,
          regionFilter: d.regionFilter,
          metricField: d.metricField,
          metricMinValue: d.metricMinValue,
        }),
      );
      if (seq !== this.previewSeq) return;
      this.previewResult.set(res);
    } catch {
      if (seq !== this.previewSeq) return;
      this.state.notify('error', 'Failed to evaluate dry-run preview.');
    } finally {
      if (seq === this.previewSeq) {
        this.previewLoading.set(false);
      }
    }
  }

  protected async saveRule(): Promise<void> {
    const d = this.draft();
    if (!d.name.trim()) {
      this.formError.set('Please enter a rule name.');
      return;
    }
    if (d.channelIds.length === 0) {
      this.formError.set('Select at least one notification destination.');
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    try {
      const id = this.editingRuleId();
      if (id) {
        await firstValueFrom(this.api.updateRule(id, d));
        this.state.notify('success', `Saved rule "${d.name}".`);
      } else {
        await firstValueFrom(this.api.createRule(d));
        this.state.notify('success', `Created rule "${d.name}".`);
      }
      await this.state.refreshAll();
      this.closeDrawer();
    } catch (err: unknown) {
      const msg = (err as { error?: { message?: string } })?.error?.message ?? 'Could not save rule.';
      this.formError.set(msg);
    } finally {
      this.saving.set(false);
    }
  }

  protected async toggleRuleActive(rule: AlertRule, isActive: boolean): Promise<void> {
    try {
      await firstValueFrom(this.api.updateRule(rule.id, { isActive }));
      await this.state.refreshAll();
      this.state.notify('info', `"${rule.name}" ${isActive ? 'activated' : 'paused'}.`);
    } catch {
      this.state.notify('error', 'Failed to update rule state.');
    }
  }

  protected async deleteRule(rule: AlertRule): Promise<void> {
    try {
      await firstValueFrom(this.api.deleteRule(rule.id));
      await this.state.refreshAll();
      this.state.notify('info', `Deleted rule "${rule.name}".`);
    } catch {
      this.state.notify('error', 'Failed to delete rule.');
    }
  }

  private emptyDraft(): Required<CreateAlertRuleDto> {
    return {
      name: '',
      category: 'natural_disaster',
      minSeverity: 'medium',
      keywords: [],
      regionFilter: null,
      metricField: 'magnitude',
      metricMinValue: 5.0,
      cooldownMinutes: 15,
      channelIds: [],
      isActive: true,
    };
  }
}
