import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBell,
  lucideFlaskConical,
  lucideHash,
  lucideMail,
  lucidePencil,
  lucidePlus,
  lucideRefreshCw,
  lucideSearch,
  lucideTrash2,
  lucideWebhook,
  lucideX,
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
import { ZardEmptyComponent } from '@/shared/components/empty';
import { ZardSwitchComponent } from '@/shared/components/switch';
import {
  formatCategoryLabel,
  severityAccentBarClass,
  SeverityBadgeComponent,
} from '@/shared/ui/severity-badge.component';

@Component({
  selector: 'app-rules-view',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    NgIcon,
    ZardButtonComponent,
    ZardSwitchComponent,
    ZardAlertComponent,
    ZardEmptyComponent,
    SeverityBadgeComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideBell,
      lucideFlaskConical,
      lucideHash,
      lucideMail,
      lucidePencil,
      lucidePlus,
      lucideRefreshCw,
      lucideSearch,
      lucideTrash2,
      lucideWebhook,
      lucideX,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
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

      <!-- Unified Search & Segmented Category Filter -->
      <search class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative w-full sm:max-w-sm">
          <ng-icon
            name="lucideSearch"
            class="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <input
            id="rules-search-input"
            name="rulesSearch"
            type="search"
            aria-label="Filter alert rules"
            placeholder="Filter by rule name or keyword..."
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
            class="w-full rounded-md border border-input bg-card py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
        </div>

        <div
          class="inline-flex flex-wrap items-center rounded-md border border-border bg-card p-0.5"
          role="group"
          aria-label="Filter by category"
        >
          @for (cat of categoryFilterOptions; track cat.value) {
            <button
              type="button"
              (click)="categoryFilter.set(cat.value)"
              class="rounded px-2.5 py-1 text-xs font-medium transition-colors"
              [class]="
                categoryFilter() === cat.value
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              "
            >
              {{ cat.shortLabel }}
            </button>
          }
        </div>
      </search>

      <!-- Structured Hairline List (Linear / Better Stack pattern) -->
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
              class="group relative flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-subtle/70 sm:flex-row sm:items-center sm:justify-between"
              [class.opacity-60]="!rule.isActive"
            >
              <!-- Left 3px Severity Bar -->
              <span
                class="absolute inset-y-2 left-0 w-[3px] rounded-r-full"
                [class]="rule.isActive ? accentBar(rule.minSeverity) : 'bg-muted-foreground/30'"
                aria-hidden="true"
              ></span>

              <!-- Left: Rule Identity & Condition Formula -->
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
                    <span class="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                      Paused
                    </span>
                  }
                </div>

                <!-- Monospace Condition Telemetry Line -->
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
                  @if (rule.keywords.length > 0) {
                    <span class="text-border">·</span>
                    <span class="truncate text-foreground/80">
                      kw: {{ rule.keywords.join(', ') }}
                    </span>
                  }
                </div>
              </div>

              <!-- Right: Compact Channel Icons + Controls -->
              <div class="flex shrink-0 items-center justify-between gap-4 pl-1.5 sm:justify-end sm:pl-0">
                <!-- Channel Icon Cluster -->
                <div class="flex items-center gap-1.5">
                  @for (ch of resolveRuleChannels(rule); track ch.id) {
                    <span
                      [title]="ch.label + ' (' + ch.channelType + ')' + (isChannelTypeGloballyDisabled(ch.channelType) ? ' — Globally Disabled' : '')"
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

                <!-- Timestamp -->
                <span class="hidden font-mono text-[11px] tabular-nums text-muted-foreground md:inline">
                  {{ rule.updatedAt | date: 'MMM d, HH:mm' }}
                </span>

                <!-- Switch + Actions -->
                <div class="flex items-center gap-2">
                  <z-switch
                    [zId]="'rule-toggle-' + rule.id"
                    [zChecked]="rule.isActive"
                    (zCheckedChange)="toggleRuleActive(rule, $event)"
                  >
                    <span class="sr-only">Toggle {{ rule.name }}</span>
                  </z-switch>

                  <button
                    z-button
                    type="button"
                    zType="ghost"
                    zSize="icon-sm"
                    [attr.aria-label]="'Edit ' + rule.name"
                    (click)="openEditDrawer(rule)"
                    class="text-muted-foreground hover:text-foreground"
                  >
                    <ng-icon name="lucidePencil" class="size-3.5" />
                  </button>

                  @if (confirmDeleteId() === rule.id) {
                    <div class="flex items-center gap-1">
                      <button
                        z-button
                        type="button"
                        zType="ghost"
                        zSize="xs"
                        (click)="confirmDeleteId.set(null)"
                      >
                        Cancel
                      </button>
                      <button
                        z-button
                        type="button"
                        zType="destructive"
                        zSize="xs"
                        (click)="deleteRule(rule)"
                      >
                        Confirm
                      </button>
                    </div>
                  } @else {
                    <button
                      z-button
                      type="button"
                      zType="ghost"
                      zSize="icon-sm"
                      [attr.aria-label]="'Delete ' + rule.name"
                      (click)="confirmDeleteId.set(rule.id)"
                      class="text-muted-foreground hover:text-rose-500"
                    >
                      <ng-icon name="lucideTrash2" class="size-3.5" />
                    </button>
                  }
                </div>
              </div>
            </div>
          }
        </div>
      }
    </div>

    <!-- Right-Side Slide-Over Rule Builder Drawer (Sticky Header + Sticky Footer + Auto-Updating Dry-Run) -->
    <dialog
      #ruleDialog
      class="drawer-right"
      aria-labelledby="rule-builder-title"
      (close)="onDrawerClosed()"
    >
      <!-- Sticky Header -->
      <div class="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 id="rule-builder-title" class="text-base font-semibold text-foreground">
            {{ editingRuleId() ? 'Edit Alert Rule' : 'New Alert Rule' }}
          </h1>
          <p class="text-xs text-muted-foreground">
            Conditions are automatically evaluated against recent events below.
          </p>
        </div>
        <button
          z-button
          type="button"
          zType="ghost"
          zSize="icon-sm"
          aria-label="Close rule builder"
          (click)="closeDrawer()"
        >
          <ng-icon name="lucideX" />
        </button>
      </div>

      <!-- Scrollable Body -->
      <form
        id="rule-builder-form"
        class="flex-1 space-y-6 overflow-y-auto px-6 py-5"
        (ngSubmit)="saveRule()"
      >
        @if (formError()) {
          <z-alert zType="destructive" zTitle="Validation Error" [zDescription]="formError()!" />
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

        <!-- Rule Name -->
        <div class="space-y-1.5">
          <label for="rule-name" class="block text-xs font-medium text-foreground">
            Rule Name <span class="text-rose-500" aria-hidden="true">*</span>
          </label>
          <input
            id="rule-name"
            name="ruleName"
            type="text"
            required
            autofocus
            placeholder="e.g. Pacific M5.0+ Earthquakes or Tech Volatility"
            [value]="draft().name"
            (input)="patchDraft({ name: $any($event.target).value })"
            class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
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
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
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
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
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

        <!-- Keywords (IME-safe) -->
        <div class="space-y-1.5">
          <label for="keyword-input" class="block text-xs font-medium text-foreground">
            Keywords <span class="font-normal text-muted-foreground">(optional · matches any)</span>
          </label>
          <div class="flex gap-2">
            <input
              id="keyword-input"
              name="keywordInput"
              type="text"
              placeholder="e.g. tsunami, NVDA, outage — press Enter"
              [value]="keywordInput()"
              (input)="keywordInput.set($any($event.target).value)"
              (keydown)="onKeywordKeydown($event)"
              class="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <button z-button type="button" zType="outline" zSize="sm" (click)="addKeyword()">
              Add
            </button>
          </div>
          @if (draft().keywords.length > 0) {
            <div class="flex flex-wrap gap-1.5 pt-1">
              @for (kw of draft().keywords; track kw) {
                <span class="inline-flex items-center gap-1 rounded border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] text-foreground">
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

        <!-- Metric Threshold & Cooldown -->
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="space-y-1.5">
            <label for="metric-field" class="block text-xs font-medium text-foreground">Metric Filter</label>
            <select
              id="metric-field"
              name="metricField"
              [value]="draft().metricField ?? ''"
              (change)="onMetricFieldChange($any($event.target).value)"
              class="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs text-foreground"
            >
              <option value="">None</option>
              <option value="magnitude">Magnitude (Quake)</option>
              <option value="percentChange">|% Change| (Market)</option>
            </select>
          </div>

          <div class="space-y-1.5">
            <label for="metric-min" class="block text-xs font-medium text-foreground">Min Threshold</label>
            <input
              id="metric-min"
              name="metricMinValue"
              type="number"
              step="0.1"
              [disabled]="!draft().metricField"
              [value]="draft().metricMinValue ?? ''"
              (input)="onMetricValueChange($any($event.target).value)"
              placeholder="5.0"
              class="w-full rounded-md border border-input bg-background px-2.5 py-2 font-mono text-xs text-foreground disabled:opacity-40"
            />
          </div>

          <div class="space-y-1.5">
            <label for="cooldown-min" class="block text-xs font-medium text-foreground">Cooldown (min)</label>
            <input
              id="cooldown-min"
              name="cooldownMinutes"
              type="number"
              min="0"
              max="1440"
              [value]="draft().cooldownMinutes"
              (input)="patchDraft({ cooldownMinutes: +$any($event.target).value || 0 })"
              class="w-full rounded-md border border-input bg-background px-2.5 py-2 font-mono text-xs text-foreground"
            />
          </div>
        </div>

        <!-- Target Destinations -->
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
                <label class="flex cursor-pointer items-center justify-between gap-3 bg-background px-3 py-2.5 text-xs transition hover:bg-surface-subtle">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      class="size-3.5 accent-sky-500"
                      [checked]="draft().channelIds.includes(ch.id)"
                      (change)="toggleChannelSelection(ch.id)"
                    />
                    <ng-icon [name]="channelIcon(ch.channelType)" class="size-3.5 text-muted-foreground" />
                    <span class="truncate font-medium text-foreground">{{ ch.label }}</span>
                    <span class="font-mono text-[10px] uppercase text-muted-foreground">{{ ch.channelType }}</span>
                  </div>
                  @if (!ch.isActive) {
                    <span class="font-mono text-[10px] uppercase text-muted-foreground">Paused</span>
                  }
                </label>
              }
            </div>
          }
        </fieldset>

        <!-- Auto-Updating Live Dry-Run Match Preview -->
        <div class="rounded-lg border border-border bg-surface-subtle p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <ng-icon name="lucideFlaskConical" class="size-3.5 text-sky-500" />
              <span class="text-xs font-semibold text-foreground">Live Dry-Run Preview</span>
              @if (previewResult(); as preview) {
                <span class="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-foreground">
                  {{ preview.matchedCount }} / {{ preview.evaluatedCount }} matched
                </span>
              }
            </div>
            <button
              z-button
              type="button"
              zType="ghost"
              zSize="icon-xs"
              aria-label="Re-evaluate dry-run preview"
              [zLoading]="previewLoading()"
              (click)="runDryRunPreview()"
            >
              <ng-icon name="lucideRefreshCw" class="size-3" />
            </button>
          </div>

          @if (previewResult(); as preview) {
            @if (preview.matches.length === 0) {
              <p class="text-xs text-muted-foreground">
                0 recent events match these criteria. Lower severity, remove a keyword, or simulate an event in Admin Console.
              </p>
            } @else {
              <ul class="space-y-2 max-h-52 overflow-y-auto pr-1">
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
          }
        </div>
      </form>

      <!-- Sticky Footer (Always Visible) -->
      <div class="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-card px-6 py-3.5">
        <span class="text-[11px] text-muted-foreground">
          Dry-run sends no notifications.
        </span>
        <div class="flex items-center gap-2">
          <button z-button type="button" zType="outline" zSize="sm" (click)="closeDrawer()">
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
      </div>
    </dialog>
  `,
})
export class RulesViewComponent implements OnDestroy {
  protected readonly state = inject(AppStateService);
  private readonly api = inject(AlertApiService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('ruleDialog');

  private previewTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly searchQuery = signal('');
  protected readonly categoryFilter = signal<RuleCategory>('all');
  protected readonly editingRuleId = signal<string | null>(null);
  protected readonly confirmDeleteId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly keywordInput = signal('');
  protected readonly previewLoading = signal(false);
  protected readonly previewResult = signal<RulePreviewResponse | null>(null);

  protected readonly draft = signal<Required<CreateAlertRuleDto>>(this.emptyDraft());

  protected readonly categoryFilterOptions: Array<{
    value: RuleCategory;
    label: string;
    shortLabel: string;
  }> = [
    { value: 'all', label: 'All Categories', shortLabel: 'All' },
    { value: 'natural_disaster', label: 'Natural Disasters', shortLabel: 'Disasters' },
    { value: 'market_movement', label: 'Market Movements', shortLabel: 'Markets' },
    { value: 'breaking_news', label: 'Breaking News', shortLabel: 'News' },
  ];

  protected readonly severityOptions: readonly EventSeverity[] = EVENT_SEVERITIES;

  protected readonly filteredRules = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.categoryFilter();
    return this.state.rules().filter((rule) => {
      if (cat !== 'all' && rule.category !== cat) return false;
      if (!q) return true;
      return (
        rule.name.toLowerCase().includes(q) ||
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

  protected formatCat(cat: RuleCategory): string {
    return formatCategoryLabel(cat);
  }

  protected accentBar(severity: EventSeverity): string {
    return severityAccentBarClass(severity);
  }

  protected channelIcon(type: string): string {
    if (type === 'email') return 'lucideMail';
    if (type === 'slack') return 'lucideHash';
    return 'lucideWebhook';
  }

  protected resolveRuleChannels(rule: AlertRule) {
    const map = new Map(this.state.channels().map((c) => [c.id, c]));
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
    this.dialogRef()?.nativeElement.showModal();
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
      metricField: rule.metricField,
      metricMinValue: rule.metricMinValue,
      cooldownMinutes: rule.cooldownMinutes,
      channelIds: [...rule.channelIds],
      isActive: rule.isActive,
    });
    this.dialogRef()?.nativeElement.showModal();
    void this.runDryRunPreview();
  }

  protected closeDrawer(): void {
    this.dialogRef()?.nativeElement.close();
  }

  protected onDrawerClosed(): void {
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

  protected onMetricFieldChange(raw: string): void {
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

  protected toggleChannelSelection(channelId: string): void {
    const existing = this.draft().channelIds;
    const next = existing.includes(channelId)
      ? existing.filter((id) => id !== channelId)
      : [...existing, channelId];
    this.patchDraft({ channelIds: next });
  }

  private scheduleLivePreview(): void {
    if (this.previewTimer) clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => {
      void this.runDryRunPreview();
    }, 200);
  }

  protected async runDryRunPreview(): Promise<void> {
    this.previewLoading.set(true);
    try {
      const d = this.draft();
      const res = await firstValueFrom(
        this.api.previewRule({
          category: d.category,
          minSeverity: d.minSeverity,
          keywords: d.keywords,
          metricField: d.metricField,
          metricMinValue: d.metricMinValue,
        }),
      );
      this.previewResult.set(res);
    } catch {
      this.state.notify('error', 'Failed to evaluate dry-run preview.');
    } finally {
      this.previewLoading.set(false);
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
      this.confirmDeleteId.set(null);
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
      metricField: 'magnitude',
      metricMinValue: 5.0,
      cooldownMinutes: 15,
      channelIds: [],
      isActive: true,
    };
  }
}
