import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EventCategory } from '@/core/models/alert.models';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardBadgeComponent } from '@/shared/components/badge';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardCardComponent } from '@/shared/components/card';
import { formatCategoryLabel, SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';

@Component({
  selector: 'app-events-feed',
  standalone: true,
  imports: [DatePipe, ZardBadgeComponent, ZardButtonComponent, ZardCardComponent, SeverityBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-xl font-semibold tracking-tight text-slate-900">World Event Stream</h2>
          <p class="text-sm text-slate-500">
            Normalized events ingested from the live USGS Earthquake API and Admin Event Simulator.
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5">
          @for (cat of categories; track cat.value) {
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
      </div>

      <div class="space-y-3">
        @for (ev of filteredEvents(); track ev.id) {
          <z-card class="p-4 flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div class="space-y-1.5 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <app-severity-badge [severity]="ev.severity" />
                <z-badge zType="outline">{{ formatCat(ev.category) }}</z-badge>
                <z-badge zType="secondary">{{ ev.source }}</z-badge>
                <span class="text-xs text-slate-500">{{ ev.region }}</span>
              </div>
              <h3 class="text-sm font-semibold text-slate-900">{{ ev.title }}</h3>
              <p class="text-xs text-slate-600 leading-relaxed">{{ ev.summary }}</p>

              <div class="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-mono text-slate-500">
                @if (ev.metrics.magnitude !== undefined) {
                  <span class="rounded bg-slate-100 px-1.5 py-0.5">M {{ ev.metrics.magnitude }}</span>
                }
                @if (ev.metrics.depthKm !== undefined) {
                  <span class="rounded bg-slate-100 px-1.5 py-0.5">Depth {{ ev.metrics.depthKm }}km</span>
                }
                @if (ev.metrics.tsunami) {
                  <span class="rounded bg-red-100 px-1.5 py-0.5 text-red-800 font-semibold">TSUNAMI FLAG</span>
                }
                @if (ev.metrics.percentChange !== undefined) {
                  <span class="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-800">
                    {{ ev.metrics.ticker ?? 'MKT' }} {{ ev.metrics.percentChange > 0 ? '+' : '' }}{{ ev.metrics.percentChange }}%
                  </span>
                }
                @if (ev.url) {
                  <a
                    [href]="ev.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-slate-700 underline hover:text-slate-950"
                  >
                    Source ↗
                  </a>
                }
              </div>
            </div>

            <div class="shrink-0 text-xs text-slate-400">
              {{ ev.occurredAt | date: 'short' }}
            </div>
          </z-card>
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
    { value: 'natural_disaster', label: 'Natural Disasters' },
    { value: 'market_movement', label: 'Market Movements' },
    { value: 'breaking_news', label: 'Breaking News' },
  ];

  protected readonly filteredEvents = computed(() => {
    const f = this.categoryFilter();
    return this.state.events().filter((e) => (f === 'all' ? true : e.category === f));
  });

  protected formatCat(cat: EventCategory): string {
    return formatCategoryLabel(cat);
  }
}
