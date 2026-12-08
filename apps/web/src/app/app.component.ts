import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBell,
  lucideGlobe,
  lucideInbox,
  lucideRadio,
  lucideSend,
  lucideShield,
  lucideUser,
  lucideX,
} from '@ng-icons/lucide';
import { AppStateService, UserTab } from '@/core/services/app-state.service';
import { AdminViewComponent } from '@/features/admin/admin-view.component';
import { ChannelsViewComponent } from '@/features/user/channels-view.component';
import { EventsFeedComponent } from '@/features/user/events-feed.component';
import { InboxViewComponent } from '@/features/user/inbox-view.component';
import { RulesViewComponent } from '@/features/user/rules-view.component';
import { ZardAlertComponent } from '@/shared/components/alert';
import { ZardBadgeComponent } from '@/shared/components/badge';
import { ZardButtonComponent } from '@/shared/components/button';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    NgIcon,
    ZardButtonComponent,
    ZardBadgeComponent,
    ZardAlertComponent,
    RulesViewComponent,
    ChannelsViewComponent,
    InboxViewComponent,
    EventsFeedComponent,
    AdminViewComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideBell,
      lucideGlobe,
      lucideInbox,
      lucideRadio,
      lucideSend,
      lucideShield,
      lucideUser,
      lucideX,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col bg-slate-50">
      <!-- Top Navigation Bar -->
      <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div class="flex items-center gap-3">
            <div class="flex size-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <ng-icon name="lucideRadio" />
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h1 class="text-base font-bold tracking-tight text-slate-900">WorldPulse</h1>
                <z-badge zType="secondary">Alerting MVP</z-badge>
              </div>
              <p class="text-[11px] text-slate-500">
                Global Event Monitoring · Pluggable Email, Slack & Webhook Delivery
              </p>
            </div>
          </div>

          <!-- Instant Role Switcher (Demo Auth Boundary — ADR-004) -->
          <div
            class="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1"
            role="group"
            aria-label="Workspace perspective switcher"
          >
            <button
              type="button"
              (click)="state.role.set('user')"
              class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class]="
                state.role() === 'user'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              "
            >
              <ng-icon name="lucideUser" />
              User View
            </button>
            <button
              type="button"
              (click)="state.role.set('admin')"
              class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class]="
                state.role() === 'admin'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              "
            >
              <ng-icon name="lucideShield" />
              Admin View
              @if (state.failedDeliveryCount() > 0) {
                <span class="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {{ state.failedDeliveryCount() }}
                </span>
              }
            </button>
          </div>
        </div>

        <!-- Secondary User Sub-Navigation -->
        @if (state.role() === 'user') {
          <nav
            aria-label="User workspace sections"
            class="border-t border-slate-100 bg-white"
          >
            <div class="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
              @for (tab of userTabs; track tab.id) {
                <button
                  type="button"
                  (click)="state.activeUserTab.set(tab.id)"
                  [attr.aria-current]="state.activeUserTab() === tab.id ? 'page' : null"
                  class="inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition"
                  [class]="
                    state.activeUserTab() === tab.id
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  "
                >
                  <ng-icon [name]="tab.icon" />
                  <span>{{ tab.label }}</span>
                  @if (tabCount(tab.id) !== null) {
                    <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {{ tabCount(tab.id) }}
                    </span>
                  }
                </button>
              }
            </div>
          </nav>
        }
      </header>

      <!-- Main Content -->
      <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        @if (state.loadError(); as error) {
          <div class="mb-6">
            <z-alert
              zType="destructive"
              zTitle="Backend API Unreachable"
              [zDescription]="error"
            />
            <div class="mt-3">
              <button z-button type="button" zType="outline" (click)="state.refreshAll()">
                Retry Connection
              </button>
            </div>
          </div>
        }

        @if (state.role() === 'admin') {
          @defer {
            <app-admin-view />
          } @placeholder {
            <div class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Loading Admin Operations Dashboard...
            </div>
          }
        } @else {
          @switch (state.activeUserTab()) {
            @case ('rules') {
              <app-rules-view />
            }
            @case ('channels') {
              @defer {
                <app-channels-view />
              } @placeholder {
                <div class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  Loading Channels...
                </div>
              }
            }
            @case ('inbox') {
              @defer {
                <app-inbox-view />
              } @placeholder {
                <div class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  Loading Notification Inbox...
                </div>
              }
            }
            @case ('events') {
              @defer {
                <app-events-feed />
              } @placeholder {
                <div class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  Loading World Events...
                </div>
              }
            }
          }
        }
      </main>

      <!-- Live Toast Announcements -->
      <div
        aria-live="polite"
        aria-atomic="false"
        class="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      >
        @for (toast of state.toasts(); track toast.id) {
          <div
            role="status"
            class="pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg"
            [class]="
              toast.kind === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : toast.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-white text-slate-900'
            "
          >
            <span>{{ toast.text }}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              (click)="state.dismissToast(toast.id)"
              class="text-slate-400 hover:text-slate-700"
            >
              <ng-icon name="lucideX" />
            </button>
          </div>
        }
      </div>
    </div>
  `,
})
export class AppComponent implements OnInit {
  protected readonly state = inject(AppStateService);

  protected readonly userTabs: Array<{ id: UserTab; label: string; icon: string }> = [
    { id: 'rules', label: 'Alert Rules', icon: 'lucideBell' },
    { id: 'channels', label: 'Channels', icon: 'lucideSend' },
    { id: 'inbox', label: 'Notification Inbox', icon: 'lucideInbox' },
    { id: 'events', label: 'World Events', icon: 'lucideGlobe' },
  ];

  ngOnInit(): void {
    void this.state.refreshAll();
  }

  protected tabCount(tab: UserTab): number | null {
    switch (tab) {
      case 'rules':
        return this.state.rules().length;
      case 'channels':
        return this.state.channels().length;
      case 'inbox':
        return this.state.deliveries().length;
      case 'events':
        return this.state.events().length;
    }
  }
}
