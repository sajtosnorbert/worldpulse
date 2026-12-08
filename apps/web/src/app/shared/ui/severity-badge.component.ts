import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EventCategory, EventSeverity } from '@/core/models/alert.models';

@Component({
  selector: 'app-severity-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider"
      [class]="badgeClasses()"
    >
      <span class="size-1.5 rounded-full" [class]="dotClasses()" aria-hidden="true"></span>
      <span>{{ severity() }}</span>
    </span>
  `,
})
export class SeverityBadgeComponent {
  readonly severity = input.required<EventSeverity>();

  protected readonly dotClasses = computed(() => {
    switch (this.severity()) {
      case 'critical':
        return 'bg-rose-500';
      case 'high':
        return 'bg-amber-500';
      case 'medium':
        return 'bg-sky-500';
      default:
        return 'bg-slate-400';
    }
  });

  protected readonly badgeClasses = computed(() => {
    switch (this.severity()) {
      case 'critical':
        return 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400';
      case 'high':
        return 'border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-400';
      case 'medium':
        return 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400';
      default:
        return 'border-border bg-secondary text-muted-foreground';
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
