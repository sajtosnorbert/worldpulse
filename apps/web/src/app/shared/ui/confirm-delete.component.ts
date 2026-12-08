import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash2 } from '@ng-icons/lucide';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardTooltipImports } from '@/shared/components/tooltip';

/**
 * Reusable inline two-step destructive action control preventing accidental 1-click deletes.
 */
@Component({
  selector: 'app-confirm-delete',
  standalone: true,
  imports: [NgIcon, ZardButtonComponent, ZardTooltipImports],
  viewProviders: [provideIcons({ lucideTrash2 })],
  host: { class: 'inline-flex items-center shrink-0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (confirming()) {
      <div class="inline-flex items-center gap-1">
        <button
          z-button
          type="button"
          zType="ghost"
          zSize="xs"
          (click)="confirming.set(false)"
        >
          Cancel
        </button>
        <button
          z-button
          type="button"
          zType="destructive"
          zSize="xs"
          (click)="onConfirm()"
        >
          {{ confirmLabel() }}
        </button>
      </div>
    } @else {
      <button
        z-button
        type="button"
        zType="ghost"
        zSize="icon-sm"
        [attr.aria-label]="ariaLabel()"
        [zTooltip]="ariaLabel()"
        (click)="confirming.set(true)"
        class="text-muted-foreground hover:text-rose-500"
      >
        <ng-icon name="lucideTrash2" class="size-3.5" />
      </button>
    }
  `,
})
export class AppConfirmDeleteComponent {
  readonly ariaLabel = input<string>('Delete item');
  readonly confirmLabel = input<string>('Confirm');
  readonly confirmed = output<void>();
  protected readonly confirming = signal(false);

  protected onConfirm(): void {
    this.confirming.set(false);
    this.confirmed.emit();
  }
}
