import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { DeliveryRecord } from '@world-alert/shared';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardEmptyComponent } from '@/shared/components/empty';
import { AppBadgeComponent, DeliveryStatusBadgeComponent } from '@/shared/ui/app-badge.component';
import { NotificationPreviewComponent } from '@/shared/ui/notification-preview.component';
import { AppSegmentedControlComponent } from '@/shared/ui/segmented-control.component';
import { SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';
import type { FilterOption } from '@/shared/ui/ui-helpers';
import { AppViewSkeletonComponent } from '@/shared/ui/view-skeleton.component';

@Component({
  selector: 'app-inbox-view',
  standalone: true,
  imports: [
    DatePipe,
    ZardEmptyComponent,
    AppBadgeComponent,
    AppSegmentedControlComponent,
    AppViewSkeletonComponent,
    DeliveryStatusBadgeComponent,
    SeverityBadgeComponent,
    NotificationPreviewComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!state.initialized()) {
      <app-view-skeleton variant="inbox" />
    } @else {
      <div class="space-y-5">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-lg font-semibold tracking-tight text-foreground">Notification Inbox</h2>
          <p class="text-xs text-muted-foreground">
            Delivery history and rendered message payloads across Email, Slack, and Webhook channels.
          </p>
        </div>

        <app-segmented-control
          [options]="statusFilters"
          [value]="statusFilter()"
          [mono]="true"
          ariaLabel="Filter notifications by status"
          (valueChange)="statusFilter.set($event)"
        />
      </div>

      @if (filteredDeliveries().length === 0) {
        <div class="rounded-lg border border-border bg-card p-10">
          <z-empty
            zTitle="No notifications match this filter"
            zDescription="Open Admin Console to poll live USGS events or trigger a simulated incident."
          />
        </div>
      } @else {
        <!-- Unified Split Master-Detail Frame (Linear Inbox Style) -->
        <div class="grid overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-12">
          <!-- Left Feed -->
          <div class="divide-y divide-border border-b border-border lg:col-span-5 lg:border-b-0 lg:border-r lg:max-h-[680px] lg:overflow-y-auto">
            @for (item of filteredDeliveries(); track item.id) {
              <button
                type="button"
                (click)="selectedId.set(item.id)"
                class="relative min-h-[96px] w-full px-4 py-3.5 text-left transition-colors space-y-1.5"
                [class]="
                  activeDelivery()?.id === item.id
                    ? 'bg-surface-subtle'
                    : 'hover:bg-surface-subtle/50'
                "
              >
                @if (activeDelivery()?.id === item.id) {
                  <span class="absolute inset-y-0 left-0 w-0.5 bg-sky-500" aria-hidden="true"></span>
                }

                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <app-badge tone="neutral">{{ item.channelType }}</app-badge>
                    <app-delivery-status-badge [status]="item.status" />
                  </div>
                  <span class="font-mono text-[10px] leading-none tabular-nums text-muted-foreground">
                    {{ item.createdAt | date: 'HH:mm' }}
                  </span>
                </div>

                <div class="text-xs font-medium text-foreground line-clamp-2 leading-snug">
                  {{ item.eventTitle ?? item.eventId }}
                </div>

                <div class="truncate text-[11px] text-muted-foreground">
                  {{ item.ruleName ?? item.ruleId }} → {{ item.channelLabel ?? item.channelType }}
                </div>

                @if (item.lastError) {
                  <div class="truncate font-mono text-[11px] text-rose-500">
                    {{ item.lastError }}
                  </div>
                }
                @if (item.suppressionReason) {
                  <div class="font-mono text-[11px] text-amber-500">
                    suppressed: {{ item.suppressionReason }}
                  </div>
                }
              </button>
            }
          </div>

          <!-- Right Detail Inspector -->
          <div class="min-h-[384px] p-5 lg:col-span-7">
            @if (activeDelivery(); as selected) {
              <div class="space-y-4">
                <div class="space-y-1.5 border-b border-border pb-4">
                  <div class="flex flex-wrap items-center gap-2">
                    @if (selected.eventSeverity) {
                      <app-severity-badge [severity]="selected.eventSeverity" />
                    }
                    <app-delivery-status-badge [status]="selected.status" />
                    <span class="font-mono text-[11px] leading-none tabular-nums text-muted-foreground">
                      attempts: {{ selected.attemptCount }} · {{ selected.createdAt | date: 'MMM d, HH:mm:ss' }}
                    </span>
                  </div>
                  <h3 class="text-sm font-semibold text-foreground leading-snug">
                    {{ selected.eventTitle }}
                  </h3>
                  <p class="text-xs text-muted-foreground">
                    Rule: <span class="text-foreground">{{ selected.ruleName }}</span> →
                    <span class="text-foreground">{{ selected.channelLabel }}</span>
                  </p>
                </div>

                @if (selected.lastError) {
                  <div class="rounded-md border border-rose-500/25 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-600 dark:text-rose-400">
                    {{ selected.lastError }}
                  </div>
                }

                @if (selected.suppressionReason) {
                  <div class="rounded-md border border-amber-500/25 bg-amber-500/10 px-3 py-2 font-mono text-xs text-amber-700 dark:text-amber-400">
                    Suppressed ({{ selected.suppressionReason }})
                  </div>
                }

                <app-notification-preview [rendered]="selected.renderedPayload" />
              </div>
            }
          </div>
        </div>
      }
      </div>
    }
  `,
})
export class InboxViewComponent {
  protected readonly state = inject(AppStateService);

  protected readonly statusFilter = signal<'all' | 'sent' | 'failed' | 'suppressed'>('all');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly statusFilters: readonly FilterOption<'all' | 'sent' | 'failed' | 'suppressed'>[] = [
    { value: 'all', label: 'All' },
    { value: 'sent', label: 'Sent' },
    { value: 'failed', label: 'Failed' },
    { value: 'suppressed', label: 'Suppressed' },
  ];

  protected readonly filteredDeliveries = computed(() => {
    const f = this.statusFilter();
    return this.state.deliveries().filter((d) => (f === 'all' ? true : d.status === f));
  });

  protected readonly activeDelivery = computed<DeliveryRecord | null>(() => {
    const list = this.filteredDeliveries();
    if (list.length === 0) return null;
    const chosen = list.find((d) => d.id === this.selectedId());
    return chosen ?? list[0];
  });
}
