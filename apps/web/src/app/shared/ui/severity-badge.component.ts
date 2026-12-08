import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EventCategory, EventSeverity } from '@/core/models/alert.models';
import { ZardBadgeComponent } from '@/shared/components/badge';

@Component({
  selector: 'app-severity-badge',
  standalone: true,
  imports: [ZardBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <z-badge [class]="badgeClasses()">
      <span aria-hidden="true">{{ symbol() }}</span>
      <span>{{ label() }}</span>
    </z-badge>
  `,
})
export class SeverityBadgeComponent {
  readonly severity = input.required<EventSeverity>();

  protected readonly label = computed(() => this.severity().toUpperCase());

  protected readonly symbol = computed(() => {
    switch (this.severity()) {
      case 'critical':
        return '●';
      case 'high':
        return '▲';
      case 'medium':
        return '◆';
      default:
        return '○';
    }
  });

  protected readonly badgeClasses = computed(() => {
    switch (this.severity()) {
      case 'critical':
        return 'bg-red-100 text-red-800 border-red-200 font-semibold';
      case 'high':
        return 'bg-amber-100 text-amber-900 border-amber-200 font-semibold';
      case 'medium':
        return 'bg-sky-100 text-sky-900 border-sky-200 font-medium';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  });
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
