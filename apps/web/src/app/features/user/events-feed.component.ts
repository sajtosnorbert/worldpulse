import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EventCategory, EventSeverity } from '@/core/models/alert.models';
import { AppStateService } from '@/core/services/app-state.service';
import {
  formatCategoryLabel,
  severityAccentBarClass,
  SeverityBadgeComponent,
} from '@/shared/ui/severity-badge.component';

@Component({
  selector: 'app-events-feed',
  standalone: true,
  imports: [DatePipe, SeverityBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-lg font-semibold tracking-tight text-foreground">World Events</h2>
          <p class="text-xs text-muted-foreground">
            Normalized stream of seismic activity, market swings, and breaking incidents.
          </p>
        </div>

        <div
          class="inline-flex flex-wrap items-center rounded-md border border-border bg-card p-0.5"
          role="group"
          aria-label="Filter world events by category"
        >
          @for (cat of categories; track cat.value) {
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
              {{ cat.label }}
            </button>
          }
        </div>
      </div>

      <div class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        @for (ev of filteredEvents(); track ev.id) {
          <article class="relative flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-surface-subtle/60 sm:flex-row sm:items-start sm:justify-between">
            <span
              class="absolute inset-y-2 left-0 w-[3px] rounded-r-full"
              [class]="accentBar(ev.severity)"
              aria-hidden="true"
            ></span>

            <div class="min-w-0 space-y-1.5 pl-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <app-severity-badge [severity]="ev.severity" />
                <span class="font-mono text-[11px] text-muted-foreground">
                  {{ formatCat(ev.category) }}
                </span>
                <span class="text-border">·</span>
                <span class="text-xs text-muted-foreground">{{ ev.region }}</span>
                <span class="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  {{ ev.source }}
                </span>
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
                  <span class="rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 font-semibold text-rose-500">
                    TSUNAMI FLAG
                  </span>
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
                @if (ev.url) {
                  <a
                    [href]="ev.url"
                    target="_blank"
                    rel="noopener noreferrer"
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
  `,
})
export class EventsFeedComponent {
  protected readonly state = inject(AppStateService);
  protected readonly categoryFilter = signal<'all' | EventCategory>('all');

  protected readonly categories: Array<{ value: 'all' | EventCategory; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'natural_disaster', label: 'Disasters' },
    { value: 'market_movement', label: 'Markets' },
    { value: 'breaking_news', label: 'News' },
  ];

  protected readonly filteredEvents = computed(() => {
    const f = this.categoryFilter();
    return this.state.events().filter((e) => (f === 'all' ? true : e.category === f));
  });

  protected formatCat(cat: EventCategory): string {
    return formatCategoryLabel(cat);
  }

  protected accentBar(sev: EventSeverity): string {
    return severityAccentBarClass(sev);
  }
}
