import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DeliveryRecord } from '@/core/models/alert.models';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardEmptyComponent } from '@/shared/components/empty';
import { NotificationPreviewComponent } from '@/shared/ui/notification-preview.component';
import { SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';

@Component({
  selector: 'app-inbox-view',
  standalone: true,
  imports: [
    DatePipe,
    ZardEmptyComponent,
    SeverityBadgeComponent,
    NotificationPreviewComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-lg font-semibold tracking-tight text-foreground">Notification Inbox</h2>
          <p class="text-xs text-muted-foreground">
            Delivery history and rendered message payloads across Email, Slack, and Webhook channels.
          </p>
        </div>

        <div
          class="inline-flex items-center rounded-md border border-border bg-card p-0.5"
          role="group"
          aria-label="Filter notifications by status"
        >
          @for (st of statusFilters; track st) {
            <button
              type="button"
              (click)="statusFilter.set(st)"
              class="rounded px-2.5 py-1 font-mono text-[11px] font-medium uppercase transition-colors"
              [class]="
                statusFilter() === st
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              "
            >
              {{ st }}
            </button>
          }
        </div>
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
                class="relative w-full px-4 py-3.5 text-left transition-colors space-y-1.5"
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
                  <div class="flex items-center gap-2">
                    <span
                      class="size-2 rounded-full"
                      [class]="statusDotClass(item.status)"
                      aria-hidden="true"
                    ></span>
                    <span class="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {{ item.channelType }} · {{ item.status }}
                    </span>
                  </div>
                  <span class="font-mono text-[10px] tabular-nums text-muted-foreground">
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
          <div class="p-5 lg:col-span-7">
            @if (activeDelivery(); as selected) {
              <div class="space-y-4">
                <div class="space-y-1.5 border-b border-border pb-4">
                  <div class="flex flex-wrap items-center gap-2">
                    @if (selected.eventSeverity) {
                      <app-severity-badge [severity]="selected.eventSeverity" />
                    }
                    <span
                      class="inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
                      [class]="statusPillClass(selected.status)"
                    >
                      {{ selected.status }}
                    </span>
                    <span class="font-mono text-[11px] tabular-nums text-muted-foreground">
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
  `,
})
export class InboxViewComponent {
  protected readonly state = inject(AppStateService);

  protected readonly statusFilter = signal<'all' | 'sent' | 'failed' | 'suppressed'>('all');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly statusFilters: Array<'all' | 'sent' | 'failed' | 'suppressed'> = [
    'all',
    'sent',
    'failed',
    'suppressed',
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

  protected statusDotClass(status: DeliveryRecord['status']): string {
    if (status === 'failed') return 'bg-rose-500';
    if (status === 'suppressed') return 'bg-amber-500';
    return 'bg-emerald-500';
  }

  protected statusPillClass(status: DeliveryRecord['status']): string {
    if (status === 'failed') {
      return 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400';
    }
    if (status === 'suppressed') {
      return 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400';
    }
    return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400';
  }
}
