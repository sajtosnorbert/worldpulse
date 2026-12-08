import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { RuleCategory } from '@world-alert/shared';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardTooltipImports } from '@/shared/components/tooltip';
import { AppBadgeComponent } from '@/shared/ui/app-badge.component';
import { AppSegmentedControlComponent } from '@/shared/ui/segmented-control.component';
import { SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';
import { AppViewSkeletonComponent } from '@/shared/ui/view-skeleton.component';
import {
  CATEGORY_FILTER_OPTIONS,
  formatCategoryLabel,
  safeExternalUrl,
  severityAccentBarClass,
} from '@/shared/ui/ui-helpers';

@Component({
  selector: 'app-events-feed',
  standalone: true,
  imports: [
    DatePipe,
    ZardTooltipImports,
    AppBadgeComponent,
    AppSegmentedControlComponent,
    AppViewSkeletonComponent,
    SeverityBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!state.initialized()) {
      <app-view-skeleton variant="events" />
    } @else {
      <div class="space-y-5">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-lg font-semibold tracking-tight text-foreground">World Events</h2>
          <p class="text-xs text-muted-foreground">
            Normalized stream of seismic activity, market swings, and breaking incidents.
          </p>
        </div>

        <app-segmented-control
          [options]="categories"
          [value]="categoryFilter()"
          ariaLabel="Filter world events by category"
          (valueChange)="categoryFilter.set($event)"
        />
      </div>

      <div class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        @for (ev of filteredEvents(); track ev.id) {
          <article class="relative flex min-h-[104px] flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-surface-subtle/80 dark:hover:bg-white/[0.03] sm:flex-row sm:items-start sm:justify-between">
            <span
              class="absolute inset-y-2 left-0 w-[3px] rounded-r-full"
              [class]="accentBar(ev.severity)"
              aria-hidden="true"
            ></span>

            <div class="min-w-0 space-y-1.5 pl-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <app-severity-badge [severity]="ev.severity" />
                <app-badge tone="neutral">{{ ev.source }}</app-badge>
                <span class="font-mono text-[11px] leading-none text-muted-foreground">
                  {{ formatCat(ev.category) }}
                </span>
                <span class="text-border">·</span>
                <span class="text-xs leading-none text-muted-foreground">{{ ev.region }}</span>
              </div>

              <h3 class="text-sm font-medium text-foreground leading-snug">{{ ev.title }}</h3>
              <p class="text-xs leading-relaxed text-muted-foreground">{{ ev.summary }}</p>

              <div class="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[11px] text-muted-foreground">
                @if (ev.metrics.magnitude !== undefined) {
                  <span class="rounded border border-border bg-surface-subtle px-1.5 py-0.5 tabular-nums text-foreground">
                    M {{ ev.metrics.magnitude }}
                  </span>
                }
                @if (ev.metrics.depthKm !== undefined) {
                  <span class="rounded border border-border bg-surface-subtle px-1.5 py-0.5 tabular-nums">
                    {{ ev.metrics.depthKm }}km depth
                  </span>
                }
                @if (ev.metrics.tsunami) {
                  <app-badge
                    tone="danger"
                    [dot]="true"
                    zTooltip="USGS tsunami advisory flag active for this seismic event"
                  >
                    Tsunami Flag
                  </app-badge>
                }
                @if (ev.metrics.percentChange !== undefined) {
                  <span
                    class="rounded border px-1.5 py-0.5 tabular-nums font-semibold"
                    [class]="
                      ev.metrics.percentChange < 0
                        ? 'border-rose-500/25 bg-rose-500/10 text-rose-500'
                        : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-500'
                    "
                  >
                    {{ ev.metrics.ticker ?? 'MKT' }} {{ ev.metrics.percentChange > 0 ? '+' : '' }}{{ ev.metrics.percentChange }}%
                  </span>
                }
                @if (safeUrl(ev.url); as eventUrl) {
                  <a
                    [href]="eventUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    zTooltip="Open original upstream event page in a new tab"
                    class="text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Source ↗
                  </a>
                }
              </div>
            </div>

            <time class="shrink-0 pl-1.5 font-mono text-[11px] tabular-nums text-muted-foreground sm:pl-0">
              {{ ev.occurredAt | date: 'MMM d, HH:mm' }}
            </time>
          </article>
        }
      </div>
      </div>
    }
  `,
})
export class EventsFeedComponent {
  protected readonly state = inject(AppStateService);
  protected readonly categoryFilter = signal<RuleCategory>('all');
  protected readonly categories = CATEGORY_FILTER_OPTIONS;

  protected readonly filteredEvents = computed(() => {
    const f = this.categoryFilter();
    return this.state.events().filter((e) => (f === 'all' ? true : e.category === f));
  });

  protected readonly formatCat = formatCategoryLabel;
  protected readonly accentBar = severityAccentBarClass;
  protected readonly safeUrl = safeExternalUrl;
}
