import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ZardSkeletonComponent } from '@/shared/components/skeleton';

export type SkeletonVariant = 'rules' | 'channels' | 'inbox' | 'events' | 'admin';

/**
 * Geometry-matched loading skeletons built on Zard UI's <z-skeleton>.
 * Mirrors the exact header, toolbar, and row/panel heights of each view so
 * swapping from @defer @placeholder or initial fetch -> hydrated UI produces zero layout shift (CLS).
 */
@Component({
  selector: 'app-view-skeleton',
  standalone: true,
  imports: [ZardSkeletonComponent],
  host: {
    class: 'block',
    role: 'status',
    'aria-label': 'Loading workspace content',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="sr-only">Loading...</span>

    @switch (variant()) {
      @case ('rules') {
        <div class="space-y-5">
          <!-- Header row (44px text block + h-7 sm button) -->
          <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div class="space-y-1.5">
              <z-skeleton class="h-6 w-28" />
              <z-skeleton class="h-3.5 w-80 max-w-full" />
            </div>
            <z-skeleton class="h-7 w-24 rounded-lg" />
          </div>

          <!-- Search (h-8 input-group) + segmented control (h-[30px]) -->
          <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <z-skeleton class="h-8 w-full rounded-lg sm:max-w-sm" />
            <z-skeleton class="h-[30px] w-72 max-w-full" />
          </div>

          <!-- Hairline rule rows -->
          <div class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            @for (i of threeRows; track i) {
              <div class="flex min-h-[70px] items-center justify-between gap-4 px-4 py-3.5">
                <div class="min-w-0 flex-1 space-y-2 pl-1.5">
                  <div class="flex items-center gap-2">
                    <z-skeleton class="h-4 w-56 max-w-[60%]" />
                    <z-skeleton class="h-5 w-16" />
                  </div>
                  <z-skeleton class="h-3 w-72 max-w-[80%]" />
                </div>
                <div class="hidden items-center gap-3 sm:flex">
                  <z-skeleton class="h-5 w-14" />
                  <z-skeleton class="h-5 w-14" />
                  <z-skeleton class="h-5 w-9 rounded-full" />
                </div>
              </div>
            }
          </div>
        </div>
      }

      @case ('channels') {
        <div class="space-y-6">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div class="space-y-1.5">
              <z-skeleton class="h-6 w-44" />
              <z-skeleton class="h-3.5 w-80 max-w-full" />
            </div>
            <div class="flex gap-1.5">
              <z-skeleton class="h-7 w-24 rounded-lg" />
              <z-skeleton class="h-7 w-24 rounded-lg" />
              <z-skeleton class="h-7 w-28 rounded-lg" />
            </div>
          </div>

          <div class="grid divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            @for (i of threeRows; track i) {
              <div class="min-h-[92px] space-y-2.5 p-4">
                <div class="flex items-center justify-between">
                  <z-skeleton class="h-4 w-24" />
                  <z-skeleton class="h-5 w-14" />
                </div>
                <z-skeleton class="h-3 w-full" />
                <z-skeleton class="h-3 w-3/4" />
              </div>
            }
          </div>

          <div class="space-y-2.5">
            <z-skeleton class="h-4 w-48" />
            <div class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
              @for (i of threeRows; track i) {
                <div class="flex min-h-[68px] items-center justify-between gap-4 px-4 py-3.5">
                  <div class="flex items-center gap-3">
                    <z-skeleton class="size-8 shrink-0" />
                    <div class="space-y-1.5">
                      <z-skeleton class="h-4 w-44" />
                      <z-skeleton class="h-3 w-60" />
                    </div>
                  </div>
                  <div class="hidden items-center gap-2 sm:flex">
                    <z-skeleton class="h-6 w-14" />
                    <z-skeleton class="h-6 w-20" />
                    <z-skeleton class="h-5 w-9 rounded-full" />
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      }

      @case ('inbox') {
        <div class="space-y-5">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div class="space-y-1.5">
              <z-skeleton class="h-6 w-40" />
              <z-skeleton class="h-3.5 w-96 max-w-full" />
            </div>
            <z-skeleton class="h-[30px] w-64 max-w-full" />
          </div>

          <div class="grid overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-12">
            <div class="divide-y divide-border border-b border-border lg:col-span-5 lg:border-b-0 lg:border-r">
              @for (i of fourRows; track i) {
                <div class="min-h-[96px] space-y-2 px-4 py-3.5">
                  <div class="flex items-center justify-between">
                    <div class="flex gap-1.5">
                      <z-skeleton class="h-5 w-14" />
                      <z-skeleton class="h-5 w-14" />
                    </div>
                    <z-skeleton class="h-3 w-10" />
                  </div>
                  <z-skeleton class="h-3.5 w-11/12" />
                  <z-skeleton class="h-3 w-2/3" />
                </div>
              }
            </div>
            <div class="min-h-[384px] space-y-4 p-5 lg:col-span-7">
              <div class="space-y-2 border-b border-border pb-4">
                <div class="flex items-center gap-2">
                  <z-skeleton class="h-5 w-16" />
                  <z-skeleton class="h-5 w-14" />
                  <z-skeleton class="h-3 w-36" />
                </div>
                <z-skeleton class="h-4 w-3/4" />
                <z-skeleton class="h-3 w-1/2" />
              </div>
              <z-skeleton class="h-56 w-full rounded-lg" />
            </div>
          </div>
        </div>
      }

      @case ('events') {
        <div class="space-y-5">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div class="space-y-1.5">
              <z-skeleton class="h-6 w-32" />
              <z-skeleton class="h-3.5 w-80 max-w-full" />
            </div>
            <z-skeleton class="h-[30px] w-72 max-w-full" />
          </div>

          <div class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            @for (i of fourRows; track i) {
              <div class="min-h-[104px] space-y-2 px-4 py-3.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <z-skeleton class="h-5 w-16" />
                    <z-skeleton class="h-5 w-24" />
                    <z-skeleton class="h-3 w-24" />
                  </div>
                  <z-skeleton class="h-3 w-20" />
                </div>
                <z-skeleton class="h-4 w-3/4" />
                <z-skeleton class="h-3 w-11/12" />
              </div>
            }
          </div>
        </div>
      }

      @case ('admin') {
        <div class="space-y-6">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div class="space-y-1.5">
              <z-skeleton class="h-6 w-44" />
              <z-skeleton class="h-3.5 w-96 max-w-full" />
            </div>
            <z-skeleton class="h-7 w-24 rounded-lg" />
          </div>

          <!-- 4-cell hairline telemetry strip -->
          <div class="grid divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 lg:divide-x">
            @for (i of fourRows; track i) {
              <div class="min-h-[102px] space-y-2 p-4">
                <z-skeleton class="h-3 w-24" />
                <z-skeleton class="h-7 w-20" />
                <z-skeleton class="h-3 w-32" />
              </div>
            }
          </div>

          <!-- 12-col operations grid -->
          <div class="grid gap-6 lg:grid-cols-12">
            <div class="min-h-[308px] space-y-4 rounded-lg border border-border bg-card p-5 lg:col-span-7">
              <div class="flex items-center justify-between border-b border-border pb-4">
                <div class="space-y-1.5">
                  <z-skeleton class="h-4 w-44" />
                  <z-skeleton class="h-3 w-64" />
                </div>
                <z-skeleton class="h-7 w-28 rounded-lg" />
              </div>
              <div class="grid gap-2 sm:grid-cols-2">
                @for (i of fourRows; track i) {
                  <z-skeleton class="h-16 w-full" />
                }
              </div>
            </div>

            <div class="min-h-[308px] divide-y divide-border rounded-lg border border-border bg-card lg:col-span-5">
              <div class="space-y-1.5 p-5">
                <z-skeleton class="h-4 w-40" />
                <z-skeleton class="h-3 w-56" />
              </div>
              @for (i of threeRows; track i) {
                <div class="flex items-center justify-between p-4">
                  <div class="space-y-1.5">
                    <z-skeleton class="h-4 w-28" />
                    <z-skeleton class="h-3 w-44" />
                  </div>
                  <z-skeleton class="h-5 w-9 rounded-full" />
                </div>
              }
            </div>
          </div>

          <!-- Audit log table skeleton -->
          <div class="min-h-[260px] divide-y divide-border rounded-lg border border-border bg-card">
            <div class="flex items-center justify-between p-5">
              <div class="space-y-1.5">
                <z-skeleton class="h-4 w-36" />
                <z-skeleton class="h-3 w-64" />
              </div>
              <div class="flex gap-2">
                <z-skeleton class="h-8 w-32" />
                <z-skeleton class="h-8 w-36" />
              </div>
            </div>
            @for (i of fourRows; track i) {
              <div class="flex items-center justify-between gap-4 px-4 py-3">
                <z-skeleton class="h-3.5 w-20" />
                <z-skeleton class="h-3.5 w-56" />
                <z-skeleton class="h-5 w-16" />
                <z-skeleton class="h-5 w-14" />
                <z-skeleton class="h-6 w-16" />
              </div>
            }
          </div>
        </div>
      }
    }
  `,
})
export class AppViewSkeletonComponent {
  readonly variant = input.required<SkeletonVariant>();

  protected readonly threeRows = [1, 2, 3];
  protected readonly fourRows = [1, 2, 3, 4];
}
