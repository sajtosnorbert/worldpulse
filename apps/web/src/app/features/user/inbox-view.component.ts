import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DeliveryRecord } from '@/core/models/alert.models';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardBadgeComponent } from '@/shared/components/badge';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardCardComponent } from '@/shared/components/card';
import { ZardEmptyComponent } from '@/shared/components/empty';
import { NotificationPreviewComponent } from '@/shared/ui/notification-preview.component';
import { SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';

@Component({
  selector: 'app-inbox-view',
  standalone: true,
  imports: [
    DatePipe,
    ZardBadgeComponent,
    ZardButtonComponent,
    ZardCardComponent,
    ZardEmptyComponent,
    SeverityBadgeComponent,
    NotificationPreviewComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-xl font-semibold tracking-tight text-slate-900">Notification Inbox</h2>
          <p class="text-sm text-slate-500">
            Inspect triggered alerts and preview the exact Email, Slack Block Kit, and Webhook payloads captured by the pipeline.
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5">
          @for (st of statusFilters; track st) {
            <button
              z-button
              type="button"
              zSize="sm"
              [zType]="statusFilter() === st ? 'default' : 'outline'"
              (click)="statusFilter.set(st)"
            >
              {{ st === 'all' ? 'All' : st.toUpperCase() }}
            </button>
          }
        </div>
      </div>

      @if (filteredDeliveries().length === 0) {
        <z-card class="p-8">
          <z-empty
            zTitle="No notifications in this view"
            zDescription="Switch to Admin View to poll the live USGS feed or inject a simulated world event."
          />
        </z-card>
      } @else {
        <div class="grid gap-5 lg:grid-cols-12">
          <!-- Left: Delivery List -->
          <div class="space-y-2.5 lg:col-span-5">
            @for (item of filteredDeliveries(); track item.id) {
              <button
                type="button"
                (click)="selectedId.set(item.id)"
                class="w-full text-left rounded-xl border p-3.5 transition space-y-1.5"
                [class]="
                  activeDelivery()?.id === item.id
                    ? 'border-slate-900 bg-white ring-2 ring-slate-900/10'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                "
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <z-badge zType="outline">{{ item.channelType.toUpperCase() }}</z-badge>
                    <z-badge [zType]="statusBadgeType(item.status)">
                      {{ item.status.toUpperCase() }}
                    </z-badge>
                  </div>
                  <span class="text-[11px] text-slate-400">
                    {{ item.createdAt | date: 'shortTime' }}
                  </span>
                </div>

                <div class="text-sm font-semibold text-slate-900 line-clamp-2">
                  {{ item.eventTitle ?? item.eventId }}
                </div>

                <div class="text-xs text-slate-500 truncate">
                  Rule: {{ item.ruleName ?? item.ruleId }} · {{ item.channelLabel ?? item.channelType }}
                </div>

                @if (item.lastError) {
                  <div class="text-xs font-medium text-red-600 line-clamp-1">
                    Error: {{ item.lastError }}
                  </div>
                }
                @if (item.suppressionReason) {
                  <div class="text-xs font-medium text-amber-700">
                    Suppressed: {{ item.suppressionReason }}
                  </div>
                }
              </button>
            }
          </div>

          <!-- Right: Rendered Message Preview -->
          <div class="lg:col-span-7">
            @if (activeDelivery(); as selected) {
              <z-card class="p-5 space-y-4 sticky top-20">
                <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div class="space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      @if (selected.eventSeverity) {
                        <app-severity-badge [severity]="selected.eventSeverity" />
                      }
                      <z-badge [zType]="statusBadgeType(selected.status)">
                        {{ selected.status.toUpperCase() }}
                      </z-badge>
                      <span class="text-xs text-slate-500">
                        Attempts: {{ selected.attemptCount }}
                      </span>
                    </div>
                    <h3 class="text-base font-semibold text-slate-900">
                      {{ selected.eventTitle }}
                    </h3>
                    <p class="text-xs text-slate-500">
                      Triggered by <strong>{{ selected.ruleName }}</strong> → {{ selected.channelLabel }}
                      · {{ selected.createdAt | date: 'medium' }}
                    </p>
                  </div>
                </div>

                @if (selected.lastError) {
                  <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <strong>Delivery Error:</strong> {{ selected.lastError }}
                  </div>
                }

                @if (selected.suppressionReason) {
                  <div class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <strong>Suppressed:</strong> {{ selected.suppressionReason }}
                  </div>
                }

                <app-notification-preview [rendered]="selected.renderedPayload" />
              </z-card>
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

  protected statusBadgeType(status: DeliveryRecord['status']) {
    if (status === 'failed') return 'destructive' as const;
    if (status === 'suppressed') return 'outline' as const;
    return 'secondary' as const;
  }
}
