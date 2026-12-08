import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  input,
  output,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { ZardButtonComponent } from '@/shared/components/button';

/**
 * Reusable right-side slide-over drawer engineered to play cleanly with Angular CDK
 * overlays (z-select dropdowns render in .cdk-overlay-container at z-index 1000 above this z-50 panel).
 */
@Component({
  selector: 'app-slide-over',
  standalone: true,
  imports: [NgIcon, ZardButtonComponent],
  viewProviders: [provideIcons({ lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <!-- Backdrop -->
      <div
        class="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] transition-opacity"
        aria-hidden="true"
        (click)="closed.emit()"
      ></div>

      <!-- Drawer Panel -->
      <div
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="titleId()"
        class="fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-full flex-col border-l border-border bg-card text-card-foreground shadow-2xl"
        [class]="size() === 'sm' ? 'max-w-[34rem]' : 'max-w-[48rem]'"
      >
        <!-- Sticky Header -->
        <div class="flex shrink-0 items-center justify-between gap-3 border-b border-border px-6 py-4">
          <div class="min-w-0">
            <h2 [id]="titleId()" class="truncate text-base font-semibold text-foreground">
              {{ title() }}
            </h2>
            @if (subtitle()) {
              <p class="truncate text-xs text-muted-foreground">{{ subtitle() }}</p>
            }
          </div>
          <button
            z-button
            type="button"
            zType="ghost"
            zSize="icon-sm"
            aria-label="Close drawer"
            (click)="closed.emit()"
          >
            <ng-icon name="lucideX" />
          </button>
        </div>

        <!-- Scrollable Body -->
        <div class="scrollbar-thin flex-1 overflow-y-auto px-6 py-5">
          <ng-content />
        </div>

        <!-- Sticky Footer -->
        <div class="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-card px-6 py-3.5 empty:hidden">
          <ng-content select="[drawer-footer]" />
        </div>
      </div>
    }
  `,
})
export class AppSlideOverComponent {
  readonly open = input.required<boolean>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly titleId = input<string>('slide-over-title');
  readonly size = input<'sm' | 'lg'>('lg');
  readonly closed = output<void>();

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (!this.open()) return;
    // Let an open CDK overlay (e.g. z-select dropdown) close first before dismissing the drawer
    if (document.querySelector('.cdk-overlay-pane')) return;
    this.closed.emit();
  }
}
