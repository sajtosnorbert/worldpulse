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
  lucideBell,
  lucideFlaskConical,
  lucidePencil,
  lucidePlus,
  lucideSearch,
  lucideSparkles,
  lucideTrash2,
  lucideTriangleAlert,
  lucideX,
} from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import {
  AlertRule,
  EventSeverity,
  MetricField,
  RuleCategory,
  RulePreviewResponse,
} from '@/core/models/alert.models';
import { AlertApiService, CreateRulePayload } from '@/core/services/alert-api.service';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardAlertComponent } from '@/shared/components/alert';
import { ZardBadgeComponent } from '@/shared/components/badge';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardCardComponent } from '@/shared/components/card';
import { ZardEmptyComponent } from '@/shared/components/empty';
import { ZardSwitchComponent } from '@/shared/components/switch';
import { formatCategoryLabel, SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';

@Component({
  selector: 'app-rules-view',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    NgIcon,
    ZardButtonComponent,
    ZardBadgeComponent,
    ZardCardComponent,
    ZardSwitchComponent,
    ZardAlertComponent,
    ZardEmptyComponent,
    SeverityBadgeComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideBell,
      lucideFlaskConical,
      lucidePencil,
      lucidePlus,
      lucideSearch,
      lucideSparkles,
      lucideTrash2,
      lucideTriangleAlert,
      lucideX,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-xl font-semibold tracking-tight text-slate-900">Alert Rules</h2>
          <p class="text-sm text-slate-500">
            Define what matters across breaking news, market swings, and natural disasters.
          </p>
        </div>
        <button z-button type="button" (click)="openCreateModal()">
          <ng-icon name="lucidePlus" />
          New Alert Rule
        </button>
      </div>

      @if (state.disabledChannelTypes().length > 0) {
        <z-alert
          zType="destructive"
          zTitle="Global Channel Kill Switch Active"
          [zDescription]="disabledChannelsBanner()"
        />
      }

      <!-- Search & Category Filter -->
      <search class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="relative flex-1">
          <ng-icon
            name="lucideSearch"
            class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            id="rules-search-input"
            name="rulesSearch"
            type="search"
            aria-label="Filter alert rules"
            placeholder="Search rules by name or keyword..."
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
            class="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />
        </div>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
          @for (cat of categoryFilterOptions; track cat.value) {
            <button
              z-button
              type="button"
              zSize="sm"
              [zType]="categoryFilter() === cat.value ? 'default' : 'outline'"
              (click)="categoryFilter.set(cat.value)"
            >
              {{ cat.label }}
            </button>
          }
        </div>
      </search>

      <!-- Rules List -->
      @if (filteredRules().length === 0) {
        <z-card class="p-8">
          <z-empty
            zIcon="lucideBell"
            zTitle="No alert rules match your filter"
            zDescription="Create a rule to start receiving notifications via Email, Slack, or Webhook."
          >
            <div class="mt-4">
              <button z-button type="button" (click)="openCreateModal()">
                <ng-icon name="lucidePlus" />
                Create your first rule
              </button>
            </div>
          </z-empty>
        </z-card>
      } @else {
        <div class="grid gap-4 md:grid-cols-2">
          @for (rule of filteredRules(); track rule.id) {
            <z-card class="p-5 flex flex-col justify-between gap-4 transition hover:border-slate-300">
              <div class="space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="space-y-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <h3 class="font-semibold text-slate-900 truncate">{{ rule.name }}</h3>
                      @if (!rule.isActive) {
                        <z-badge zType="secondary">Paused</z-badge>
                      }
                    </div>
                    <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <z-badge zType="outline">{{ formatCat(rule.category) }}</z-badge>
                      <app-severity-badge [severity]="rule.minSeverity" />
                      <span>Cooldown: {{ rule.cooldownMinutes }}m</span>
                    </div>
                  </div>
                  <z-switch
                    [zId]="'rule-toggle-' + rule.id"
                    [zChecked]="rule.isActive"
                    (zCheckedChange)="toggleRuleActive(rule, $event)"
                  >
                    <span class="sr-only">Toggle {{ rule.name }}</span>
                  </z-switch>
                </div>

                @if (rule.keywords.length > 0) {
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-xs font-medium text-slate-500">Keywords:</span>
                    @for (kw of rule.keywords; track kw) {
                      <span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {{ kw }}
                      </span>
                    }
                  </div>
                }

                @if (rule.metricField && rule.metricMinValue !== null) {
                  <div class="text-xs text-slate-600">
                    <span class="font-medium text-slate-500">Threshold:</span>
                    <span class="ml-1 rounded bg-indigo-50 px-2 py-0.5 font-mono font-semibold text-indigo-800">
                      {{
                        rule.metricField === 'percentChange'
                          ? '|percentChange| ≥ ' + rule.metricMinValue + '%'
                          : 'magnitude ≥ ' + rule.metricMinValue
                      }}
                    </span>
                  </div>
                }

                <div class="flex flex-wrap items-center gap-1.5 pt-1">
                  <span class="text-xs font-medium text-slate-500">Channels:</span>
                  @for (ch of resolveRuleChannels(rule); track ch.id) {
                    <z-badge
                      [zType]="isChannelTypeGloballyDisabled(ch.channelType) ? 'destructive' : 'secondary'"
                    >
                      {{ ch.channelType.toUpperCase() }} · {{ ch.label }}
                      @if (isChannelTypeGloballyDisabled(ch.channelType)) {
                        (Disabled)
                      }
                    </z-badge>
                  }
                  @if (resolveRuleChannels(rule).length === 0) {
                    <span class="text-xs text-amber-700">No active channels linked</span>
                  }
                </div>
              </div>

              <div class="flex items-center justify-between border-t border-slate-100 pt-3">
                <span class="text-xs text-slate-400">
                  Updated {{ rule.updatedAt | date: 'short' }}
                </span>
                <div class="flex items-center gap-1.5">
                  <button
                    z-button
                    type="button"
                    zType="outline"
                    zSize="sm"
                    (click)="openEditModal(rule)"
                  >
                    <ng-icon name="lucidePencil" />
                    Edit
                  </button>
                  @if (confirmDeleteId() === rule.id) {
                    <button
                      z-button
                      type="button"
                      zType="ghost"
                      zSize="sm"
                      (click)="confirmDeleteId.set(null)"
                    >
                      Cancel
                    </button>
                    <button
                      z-button
                      type="button"
                      zType="destructive"
                      zSize="sm"
                      (click)="deleteRule(rule)"
                    >
                      Confirm Delete
                    </button>
                  } @else {
                    <button
                      z-button
                      type="button"
                      zType="destructive"
                      zSize="sm"
                      (click)="confirmDeleteId.set(rule.id)"
                    >
                      <ng-icon name="lucideTrash2" />
                      Delete
                    </button>
                  }
                </div>
              </div>
            </z-card>
          }
        </div>
      }
    </div>

    <!-- Native Modal <dialog>: Interactive Alert Rule Builder + Live Dry-Run Preview -->
    <dialog
      #ruleDialog
      aria-labelledby="rule-builder-title"
      (close)="onDialogClosed()"
    >
      <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div>
          <h1 id="rule-builder-title" class="text-lg font-semibold text-slate-900">
            {{ editingRuleId() ? 'Edit Alert Rule' : 'Create Alert Rule' }}
          </h1>
          <p class="text-xs text-slate-500">
            Configure conditions on the left, then dry-run against recent events on the right before saving.
          </p>
        </div>
        <button
          z-button
          type="button"
          zType="ghost"
          zSize="icon-sm"
          aria-label="Close rule builder"
          (click)="closeModal()"
        >
          <ng-icon name="lucideX" />
        </button>
      </div>

      <form
        class="grid gap-6 p-6 lg:grid-cols-12 max-h-[76dvh] overflow-y-auto"
        (ngSubmit)="saveRule()"
      >
        <!-- Left: Rule Configuration -->
        <div class="space-y-5 lg:col-span-7">
          @if (formError()) {
            <z-alert zType="destructive" zTitle="Please fix validation issues" [zDescription]="formError()!" />
          }

          <div class="space-y-1.5">
            <label for="rule-name" class="block text-sm font-medium text-slate-800">
              Rule Name <span class="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="rule-name"
              name="ruleName"
              type="text"
              required
              autofocus
              placeholder="e.g. Major Pacific Earthquakes or Tech Sell-offs"
              [value]="draft().name"
              (input)="patchDraft({ name: $any($event.target).value })"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <fieldset class="space-y-2">
            <legend class="text-sm font-medium text-slate-800">Event Category</legend>
            <div class="grid grid-cols-2 gap-2">
              @for (cat of categoryFilterOptions; track cat.value) {
                <label
                  class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition"
                  [class]="
                    draft().category === cat.value
                      ? 'border-slate-900 bg-slate-900 text-white font-medium'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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
                  <span>{{ cat.label }}</span>
                </label>
              }
            </div>
          </fieldset>

          <fieldset class="space-y-2">
            <legend class="text-sm font-medium text-slate-800">Minimum Severity</legend>
            <div class="grid grid-cols-4 gap-2">
              @for (sev of severityOptions; track sev) {
                <label
                  class="flex cursor-pointer items-center justify-center rounded-lg border px-2 py-1.5 text-xs font-semibold uppercase transition"
                  [class]="
                    draft().minSeverity === sev
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  "
                >
                  <input
                    type="radio"
                    name="ruleSeverity"
                    class="sr-only"
                    [value]="sev"
                    [checked]="draft().minSeverity === sev"
                    (change)="patchDraft({ minSeverity: sev })"
                  />
                  <span>{{ sev }}</span>
                </label>
              }
            </div>
          </fieldset>

          <!-- Keyword Chips (IME-safe Enter handler) -->
          <div class="space-y-1.5">
            <label for="keyword-input" class="block text-sm font-medium text-slate-800">
              Keywords <span class="text-xs font-normal text-slate-400">(optional — matches ANY keyword)</span>
            </label>
            <div class="flex gap-2">
              <input
                id="keyword-input"
                type="text"
                placeholder="Type keyword (e.g. tsunami, NVDA, outage) and press Enter"
                [value]="keywordInput()"
                (input)="keywordInput.set($any($event.target).value)"
                (keydown)="onKeywordKeydown($event)"
                class="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
              <button z-button type="button" zType="outline" (click)="addKeyword()">Add</button>
            </div>
            @if (draft().keywords.length > 0) {
              <div class="flex flex-wrap gap-1.5 pt-1">
                @for (kw of draft().keywords; track kw) {
                  <span class="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                    {{ kw }}
                    <button
                      type="button"
                      [attr.aria-label]="'Remove keyword ' + kw"
                      (click)="removeKeyword(kw)"
                      class="rounded-full p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    >
                      ×
                    </button>
                  </span>
                }
              </div>
            }
          </div>

          <!-- Metric Threshold & Cooldown -->
          <div class="grid gap-4 sm:grid-cols-3">
            <div class="space-y-1.5">
              <label for="metric-field" class="block text-sm font-medium text-slate-800">Metric Filter</label>
              <select
                id="metric-field"
                [value]="draft().metricField ?? ''"
                (change)="onMetricFieldChange($any($event.target).value)"
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">None</option>
                <option value="magnitude">Magnitude (Quake)</option>
                <option value="percentChange">|% Change| (Market)</option>
              </select>
            </div>

            <div class="space-y-1.5">
              <label for="metric-min" class="block text-sm font-medium text-slate-800">Min Value</label>
              <input
                id="metric-min"
                type="number"
                step="0.1"
                [disabled]="!draft().metricField"
                [value]="draft().metricMinValue ?? ''"
                (input)="onMetricValueChange($any($event.target).value)"
                placeholder="e.g. 5.0"
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <div class="space-y-1.5">
              <label for="cooldown-min" class="block text-sm font-medium text-slate-800">Cooldown (min)</label>
              <input
                id="cooldown-min"
                type="number"
                min="0"
                max="1440"
                [value]="draft().cooldownMinutes"
                (input)="patchDraft({ cooldownMinutes: +$any($event.target).value || 0 })"
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <!-- Target Notification Channels -->
          <fieldset class="space-y-2">
            <legend class="text-sm font-medium text-slate-800">
              Deliver To Channels <span class="text-red-600" aria-hidden="true">*</span>
            </legend>
            @if (state.channels().length === 0) {
              <p class="text-xs text-amber-700">
                No channels configured yet. Add an Email, Slack, or Webhook channel first.
              </p>
            } @else {
              <div class="space-y-2">
                @for (ch of state.channels(); track ch.id) {
                  <label
                    class="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-sm hover:bg-slate-50"
                  >
                    <div class="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        class="size-4 accent-slate-900"
                        [checked]="draft().channelIds.includes(ch.id)"
                        (change)="toggleChannelSelection(ch.id)"
                      />
                      <div>
                        <span class="font-medium text-slate-900">{{ ch.label }}</span>
                        <span class="ml-2 text-xs uppercase text-slate-500">{{ ch.channelType }}</span>
                      </div>
                    </div>
                    @if (!ch.isActive) {
                      <z-badge zType="secondary">Paused</z-badge>
                    }
                  </label>
                }
              </div>
            }
          </fieldset>

          <div class="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button z-button type="button" zType="outline" (click)="closeModal()">Cancel</button>
            <button z-button type="submit" [zLoading]="saving()">
              {{ editingRuleId() ? 'Save Changes' : 'Create Rule' }}
            </button>
          </div>
        </div>

        <!-- Right: Live Human Summary + Dry-Run Preview -->
        <div class="space-y-4 lg:col-span-5">
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div class="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <ng-icon name="lucideSparkles" />
              Live Rule Summary
            </div>
            <p class="text-sm leading-relaxed text-slate-800">{{ humanSummary() }}</p>
          </div>

          <div class="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h2 class="text-sm font-semibold text-slate-900">Test Against Recent Events</h2>
                <p class="text-xs text-slate-500">Dry-run matching before saving (sends no alerts).</p>
              </div>
              <button
                z-button
                type="button"
                zType="secondary"
                zSize="sm"
                [zLoading]="previewLoading()"
                (click)="runDryRunPreview()"
              >
                <ng-icon name="lucideFlaskConical" />
                Run Test
              </button>
            </div>

            @if (previewResult(); as preview) {
              <div class="rounded-lg bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200">
                Matched <span class="font-bold text-slate-900">{{ preview.matchedCount }}</span>
                of {{ preview.evaluatedCount }} recent world events
              </div>

              @if (preview.matches.length === 0) {
                <p class="text-xs text-slate-500 py-2">
                  No recent events matched these filters. Try lowering severity or removing a keyword, or simulate an event in Admin View.
                </p>
              } @else {
                <ul class="space-y-2 max-h-72 overflow-y-auto pr-1">
                  @for (item of preview.matches; track item.event.id) {
                    <li class="rounded-lg border border-slate-200 p-2.5 space-y-1">
                      <div class="flex items-start justify-between gap-2">
                        <span class="text-xs font-semibold text-slate-900 leading-snug">
                          {{ item.event.title }}
                        </span>
                        <app-severity-badge [severity]="item.event.severity" />
                      </div>
                      <div class="flex flex-wrap gap-1">
                        @for (reason of item.reasons; track reason) {
                          <span class="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-800">
                            ✓ {{ reason }}
                          </span>
                        }
                      </div>
                    </li>
                  }
                </ul>
              }
            } @else {
              <div class="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                Click <strong>Run Test</strong> to see which stored USGS and simulated events would trigger this rule.
              </div>
            }
          </div>
        </div>
      </form>
    </dialog>
  `,
})
export class RulesViewComponent {
  protected readonly state = inject(AppStateService);
  private readonly api = inject(AlertApiService);

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('ruleDialog');

  protected readonly searchQuery = signal('');
  protected readonly categoryFilter = signal<RuleCategory>('all');
  protected readonly editingRuleId = signal<string | null>(null);
  protected readonly confirmDeleteId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly keywordInput = signal('');
  protected readonly previewLoading = signal(false);
  protected readonly previewResult = signal<RulePreviewResponse | null>(null);

  protected readonly draft = signal<CreateRulePayload>(this.emptyDraft());

  protected readonly categoryFilterOptions: Array<{ value: RuleCategory; label: string }> = [
    { value: 'all', label: 'All Categories' },
    { value: 'natural_disaster', label: 'Natural Disasters' },
    { value: 'market_movement', label: 'Market Movements' },
    { value: 'breaking_news', label: 'Breaking News' },
  ];

  protected readonly severityOptions: EventSeverity[] = ['low', 'medium', 'high', 'critical'];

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
    return `Delivery for ${names} is currently paused globally by an administrator. Matched alerts will be recorded as suppressed until re-enabled.`;
  });

  protected readonly humanSummary = computed(() => {
    const d = this.draft();
    const catPhrase =
      d.category === 'all'
        ? 'any world event reaches'
        : `${formatCategoryLabel(d.category).toLowerCase()} reach`;
    const parts: string[] = [
      `Notify via ${d.channelIds.length} channel(s) when ${catPhrase} at least ${d.minSeverity.toUpperCase()} severity`,
    ];
    if (d.keywords.length > 0) {
      parts.push(`matching keywords [${d.keywords.join(', ')}]`);
    }
    if (d.metricField && d.metricMinValue !== null) {
      parts.push(
        d.metricField === 'percentChange'
          ? `with |% change| ≥ ${d.metricMinValue}%`
          : `with magnitude ≥ ${d.metricMinValue}`,
      );
    }
    parts.push(
      d.cooldownMinutes > 0
        ? `with a ${d.cooldownMinutes}-minute cooldown per channel.`
        : 'with no cooldown throttling.',
    );
    return parts.join(', ');
  });

  protected formatCat(cat: RuleCategory): string {
    return formatCategoryLabel(cat);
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

  protected openCreateModal(): void {
    this.editingRuleId.set(null);
    this.formError.set(null);
    this.previewResult.set(null);
    this.keywordInput.set('');
    const defaultChannels = this.state.channels().slice(0, 2).map((c) => c.id);
    this.draft.set({ ...this.emptyDraft(), channelIds: defaultChannels });
    this.dialogRef()?.nativeElement.showModal();
    void this.runDryRunPreview();
  }

  protected openEditModal(rule: AlertRule): void {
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

  protected closeModal(): void {
    this.dialogRef()?.nativeElement.close();
  }

  protected onDialogClosed(): void {
    this.formError.set(null);
  }

  protected patchDraft(partial: Partial<CreateRulePayload>): void {
    this.draft.update((prev) => ({ ...prev, ...partial }));
  }

  protected onCategorySelect(category: RuleCategory): void {
    const nextMetric: MetricField | null =
      category === 'natural_disaster'
        ? 'magnitude'
        : category === 'market_movement'
          ? 'percentChange'
          : null;
    this.patchDraft({
      category,
      metricField: nextMetric,
      metricMinValue: nextMetric === 'magnitude' ? 5.0 : nextMetric === 'percentChange' ? 4.0 : null,
    });
  }

  protected onMetricFieldChange(raw: string): void {
    const field = raw === 'magnitude' || raw === 'percentChange' ? raw : null;
    this.patchDraft({
      metricField: field,
      metricMinValue: field ? (this.draft().metricMinValue ?? (field === 'magnitude' ? 5.0 : 4.0)) : null,
    });
  }

  protected onMetricValueChange(raw: string): void {
    const num = raw === '' ? null : Number(raw);
    this.patchDraft({ metricMinValue: num !== null && !Number.isNaN(num) ? num : null });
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
      this.patchDraft({ keywords: [...current, value] });
    }
    this.keywordInput.set('');
  }

  protected removeKeyword(keyword: string): void {
    this.patchDraft({
      keywords: this.draft().keywords.filter((k) => k !== keyword),
    });
  }

  protected toggleChannelSelection(channelId: string): void {
    const existing = this.draft().channelIds;
    const next = existing.includes(channelId)
      ? existing.filter((id) => id !== channelId)
      : [...existing, channelId];
    this.patchDraft({ channelIds: next });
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
      this.state.notify('error', 'Failed to run rule dry-run preview.');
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
      this.formError.set('Select at least one notification channel.');
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    try {
      const id = this.editingRuleId();
      if (id) {
        await firstValueFrom(this.api.updateRule(id, d));
        this.state.notify('success', `Updated rule "${d.name}".`);
      } else {
        await firstValueFrom(this.api.createRule(d));
        this.state.notify('success', `Created rule "${d.name}".`);
      }
      await this.state.refreshAll();
      this.closeModal();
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
      this.state.notify('info', `Rule "${rule.name}" ${isActive ? 'activated' : 'paused'}.`);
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

  private emptyDraft(): CreateRulePayload {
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
