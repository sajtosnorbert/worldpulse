import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheckCheck, lucideSearch } from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import type { DeliveryRecord } from '@world-alert/shared';
import { AlertApiService } from '@/core/services/alert-api.service';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardEmptyComponent } from '@/shared/components/empty';
import { ZardInputComponent } from '@/shared/components/input';
import { ZardInputGroupImports } from '@/shared/components/input-group';
import { ZardSelectImports } from '@/shared/components/select';
import { ZardTooltipImports } from '@/shared/components/tooltip';
import { AppBadgeComponent, DeliveryStatusBadgeComponent } from '@/shared/ui/app-badge.component';
import { NotificationPreviewComponent } from '@/shared/ui/notification-preview.component';
import { AppSegmentedControlComponent } from '@/shared/ui/segmented-control.component';
import { SeverityBadgeComponent } from '@/shared/ui/severity-badge.component';
import {
  extractSingleSelectValue,
  severityAccentBarClass,
  type FilterOption,
} from '@/shared/ui/ui-helpers';
import { AppViewSkeletonComponent } from '@/shared/ui/view-skeleton.component';

@Component({
  selector: 'app-inbox-view',
  standalone: true,
  imports: [
    DatePipe,
    NgIcon,
    ZardButtonComponent,
    ZardEmptyComponent,
    ZardInputComponent,
    ZardInputGroupImports,
    ZardSelectImports,
    ZardTooltipImports,
    AppBadgeComponent,
    AppSegmentedControlComponent,
    AppViewSkeletonComponent,
    DeliveryStatusBadgeComponent,
    SeverityBadgeComponent,
    NotificationPreviewComponent,
  ],
  viewProviders: [provideIcons({ lucideCheckCheck, lucideSearch })],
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

          <div class="flex flex-wrap items-center gap-2">
            @if (state.unreadInboxCount() > 0) {
              <button
                z-button
                type="button"
                zType="outline"
                zSize="sm"
                zTooltip="Mark every unread alert in your inbox as read"
                [disabled]="markingAll()"
                (click)="markAllRead()"
              >
                <ng-icon name="lucideCheckCheck" class="size-3.5" />
                Mark all read ({{ state.unreadInboxCount() }})
              </button>
            }

            <app-segmented-control
              [options]="statusFilters"
              [value]="statusFilter()"
              [mono]="true"
              ariaLabel="Filter notifications by status"
              (valueChange)="statusFilter.set($event)"
            />
          </div>
        </div>

        <!-- Search & Channel Filter Toolbar -->
        <search class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div class="w-full sm:max-w-sm">
            <z-input-group class="bg-card">
              <z-input-group-addon>
                <ng-icon name="lucideSearch" class="size-3.5 text-muted-foreground" />
              </z-input-group-addon>
              <input
                z-input
                id="inbox-search-input"
                name="inboxSearch"
                type="search"
                aria-label="Search notifications"
                placeholder="Search by event, rule, or destination..."
                [value]="searchQuery()"
                (input)="searchQuery.set($any($event.target).value)"
              />
            </z-input-group>
          </div>

          <div class="flex items-center gap-2">
            <z-select
              id="inbox-channel-filter"
              class="w-40"
              zSize="sm"
              [zValue]="channelFilter()"
              zPlaceholder="All Channels"
              (zSelectionChange)="channelFilter.set(asSingle($event))"
            >
              <z-select-item zValue="all">All Channels</z-select-item>
              @for (ct of state.channelTypes(); track ct.type) {
                <z-select-item [zValue]="ct.type">{{ ct.displayName }}</z-select-item>
              }
            </z-select>
          </div>
        </search>

        @if (filteredDeliveries().length === 0) {
          <div class="rounded-lg border border-border bg-card p-10">
            <z-empty
              zTitle="No notifications match this filter"
              zDescription="Adjust your search/channel filter, or trigger a live poll / simulated incident from Admin Console."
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
                  (click)="selectDelivery(item)"
                  class="group relative min-h-[96px] w-full px-4 py-3.5 text-left transition-colors space-y-1.5"
                  [class]="
                    activeDelivery()?.id === item.id
                      ? 'bg-surface-subtle dark:bg-white/[0.06]'
                      : 'hover:bg-accent/50 dark:hover:bg-white/[0.04]'
                  "
                >
                  <span
                    class="absolute inset-y-0 left-0 w-[3px] transition-opacity"
                    [class]="
                      accentBar(item.eventSeverity) +
                      ' ' +
                      (activeDelivery()?.id === item.id
                        ? 'opacity-100'
                        : 'opacity-30 group-hover:opacity-85')
                    "
                    aria-hidden="true"
                  ></span>

                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5">
                      @if (!item.readAt) {
                        <span
                          class="size-2 shrink-0 rounded-full bg-sky-500"
                          zTooltip="Unread notification"
                          zPosition="right"
                          aria-label="Unread"
                        ></span>
                      }
                      <app-badge tone="neutral">{{ item.channelType }}</app-badge>
                      <app-delivery-status-badge [status]="item.status" />
                    </div>
                    <span class="font-mono text-[10px] leading-none tabular-nums text-muted-foreground">
                      {{ item.createdAt | date: 'HH:mm' }}
                    </span>
                  </div>

                  <div
                    class="text-xs line-clamp-2 leading-snug"
                    [class]="!item.readAt ? 'font-semibold text-foreground' : 'font-medium text-foreground/85'"
                  >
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
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex flex-wrap items-center gap-2">
                        @if (selected.eventSeverity) {
                          <app-severity-badge [severity]="selected.eventSeverity" />
                        }
                        <app-delivery-status-badge [status]="selected.status" />
                        <span class="font-mono text-[11px] leading-none tabular-nums text-muted-foreground">
                          attempts: {{ selected.attemptCount }} · {{ selected.createdAt | date: 'MMM d, HH:mm:ss' }}
                        </span>
                      </div>

                      @if (!selected.readAt) {
                        <button
                          z-button
                          type="button"
                          zType="ghost"
                          zSize="xs"
                          (click)="markSingleRead(selected)"
                        >
                          <ng-icon name="lucideCheckCheck" class="size-3" />
                          Mark read
                        </button>
                      }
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
  private readonly api = inject(AlertApiService);

  protected readonly statusFilter = signal<'all' | 'sent' | 'failed' | 'suppressed'>('all');
  protected readonly channelFilter = signal('all');
  protected readonly searchQuery = signal('');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly markingAll = signal(false);

  protected readonly statusFilters: readonly FilterOption<'all' | 'sent' | 'failed' | 'suppressed'>[] = [
    { value: 'all', label: 'All' },
    { value: 'sent', label: 'Sent' },
    { value: 'failed', label: 'Failed' },
    { value: 'suppressed', label: 'Suppressed' },
  ];

  protected readonly asSingle = extractSingleSelectValue;

  protected accentBar(severity: DeliveryRecord['eventSeverity']): string {
    return severityAccentBarClass(severity ?? 'low');
  }

  protected readonly filteredDeliveries = computed(() => {
    const f = this.statusFilter();
    const ch = this.channelFilter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.state.deliveries().filter((d) => {
      if (f !== 'all' && d.status !== f) return false;
      if (ch !== 'all' && d.channelType !== ch) return false;
      if (!q) return true;
      return (
        (d.eventTitle ?? '').toLowerCase().includes(q) ||
        (d.ruleName ?? '').toLowerCase().includes(q) ||
        (d.channelLabel ?? '').toLowerCase().includes(q) ||
        (d.lastError ?? '').toLowerCase().includes(q)
      );
    });
  });

  protected readonly activeDelivery = computed<DeliveryRecord | null>(() => {
    const list = this.filteredDeliveries();
    if (list.length === 0) return null;
    const chosen = list.find((d) => d.id === this.selectedId());
    return chosen ?? list[0];
  });

  protected selectDelivery(item: DeliveryRecord): void {
    this.selectedId.set(item.id);
    if (!item.readAt) {
      void this.markSingleRead(item);
    }
  }

  protected async markSingleRead(item: DeliveryRecord): Promise<void> {
    try {
      const updated = await firstValueFrom(this.api.markDeliveryRead(item.id));
      this.state.deliveries.update((list) =>
        list.map((d) => (d.id === updated.id ? { ...d, readAt: updated.readAt } : d)),
      );
    } catch {
      // non-fatal
    }
  }

  protected async markAllRead(): Promise<void> {
    this.markingAll.set(true);
    try {
      const res = await firstValueFrom(this.api.markAllDeliveriesRead());
      const now = new Date().toISOString();
      this.state.deliveries.update((list) =>
        list.map((d) => ({ ...d, readAt: d.readAt ?? now })),
      );
      if (res.updated > 0) {
        this.state.notify('info', `Marked ${res.updated} notification(s) as read.`);
      }
    } catch {
      this.state.notify('error', 'Could not mark notifications as read.');
    } finally {
      this.markingAll.set(false);
    }
  }
}
