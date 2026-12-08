import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { EventCategory, EventSeverity } from '@world-alert/shared';
import { AppBadgeComponent, type BadgeTone } from './app-badge.component';

@Component({
  selector: 'app-severity-badge',
  standalone: true,
  imports: [AppBadgeComponent],
  host: {
    class: 'inline-flex items-center shrink-0',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [tone]="tone()" [dot]="true">{{ severity() }}</app-badge>
  `,
})
export class SeverityBadgeComponent {
  readonly severity = input.required<EventSeverity>();

  protected readonly tone = computed<BadgeTone>(() => {
    switch (this.severity()) {
      case 'critical':
        return 'danger';
      case 'high':
        return 'warning';
      case 'medium':
        return 'info';
      default:
        return 'neutral';
    }
  });
}

export function severityAccentBarClass(severity: EventSeverity): string {
  switch (severity) {
    case 'critical':
      return 'bg-rose-500';
    case 'high':
      return 'bg-amber-500';
    case 'medium':
      return 'bg-sky-500';
    default:
      return 'bg-slate-400/70';
  }
}

export function formatCategoryLabel(category: EventCategory | 'all'): string {
  switch (category) {
    case 'natural_disaster':
      return 'Natural Disasters';
    case 'market_movement':
      return 'Market Movements';
    case 'breaking_news':
      return 'Breaking News';
    default:
      return 'All Categories';
  }
}
