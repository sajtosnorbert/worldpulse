import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { DeliveryStatus } from '@world-alert/shared';
import { ZardBadgeComponent } from '@/shared/components/badge';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/**
 * Unified reusable badge primitive built on ZardBadgeComponent.
 * Guarantees consistent 20px height (h-5), baseline-free flex host alignment,
 * and disciplined semantic tones across Light and Dark themes.
 */
@Component({
  selector: 'app-badge',
  standalone: true,
  imports: [ZardBadgeComponent],
  host: {
    class: 'inline-flex items-center shrink-0',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <z-badge [zClass]="badgeClasses()">
      @if (dot()) {
        <span
          class="size-1.5 shrink-0 rounded-full"
          [class]="dotClasses()"
          aria-hidden="true"
        ></span>
      }
      <span class="inline-flex items-center gap-1 leading-none">
        <ng-content />
      </span>
    </z-badge>
  `,
})
export class AppBadgeComponent {
  readonly tone = input<BadgeTone>('neutral');
  readonly dot = input<boolean>(false);

  protected readonly dotClasses = computed(() => {
    switch (this.tone()) {
      case 'danger':
        return 'bg-rose-500';
      case 'warning':
        return 'bg-amber-500';
      case 'info':
        return 'bg-sky-500';
      case 'success':
        return 'bg-emerald-500';
      default:
        return 'bg-slate-400';
    }
  });

  protected readonly badgeClasses = computed(() => {
    const base =
      'h-5 rounded-md border px-1.5 py-0 font-mono text-[10px] font-semibold uppercase leading-none tracking-wider gap-1.5';
    switch (this.tone()) {
      case 'danger':
        return `${base} border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400`;
      case 'warning':
        return `${base} border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-400`;
      case 'info':
        return `${base} border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400`;
      case 'success':
        return `${base} border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400`;
      default:
        return `${base} border-border bg-secondary text-muted-foreground`;
    }
  });
}

@Component({
  selector: 'app-delivery-status-badge',
  standalone: true,
  imports: [AppBadgeComponent],
  host: {
    class: 'inline-flex items-center shrink-0',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [tone]="tone()" [dot]="dot()">{{ status() }}</app-badge>
  `,
})
export class DeliveryStatusBadgeComponent {
  readonly status = input.required<DeliveryStatus>();
  readonly dot = input<boolean>(true);

  protected readonly tone = computed<BadgeTone>(() => {
    switch (this.status()) {
      case 'failed':
        return 'danger';
      case 'suppressed':
        return 'warning';
      default:
        return 'success';
    }
  });
}
