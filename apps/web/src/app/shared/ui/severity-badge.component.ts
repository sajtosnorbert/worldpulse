import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { EventSeverity } from '@world-alert/shared';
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
