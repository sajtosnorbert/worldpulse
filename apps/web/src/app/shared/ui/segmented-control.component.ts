import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { FilterOption } from './ui-helpers';

@Component({
  selector: 'app-segmented-control',
  standalone: true,
  host: { class: 'inline-flex shrink-0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="inline-flex flex-wrap items-center rounded-md border border-border bg-card p-0.5"
      role="group"
      [attr.aria-label]="ariaLabel()"
    >
      @for (opt of options(); track opt.value) {
        <button
          type="button"
          (click)="valueChange.emit(opt.value)"
          class="rounded px-2.5 py-1 text-xs font-medium transition-colors"
          [class]="
            (mono() ? 'font-mono text-[11px] uppercase ' : '') +
            (value() === opt.value
              ? 'bg-secondary text-foreground shadow-xs dark:bg-white/10 dark:text-white'
              : 'text-muted-foreground hover:text-foreground')
          "
        >
          {{ opt.shortLabel ?? opt.label }}
        </button>
      }
    </div>
  `,
})
export class AppSegmentedControlComponent<T extends string = string> {
  readonly options = input.required<readonly FilterOption<T>[]>();
  readonly value = input.required<T>();
  readonly ariaLabel = input<string>('Filter options');
  readonly mono = input<boolean>(false);
  readonly valueChange = output<T>();
}
