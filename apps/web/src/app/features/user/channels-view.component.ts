import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideHash,
  lucideMail,
  lucidePencil,
  lucideSend,
  lucideWebhook,
} from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import type {
  ChannelTypeWithStatus,
  SendResult,
  UserChannel,
} from '@world-alert/shared';
import { AlertApiService } from '@/core/services/alert-api.service';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardAlertComponent } from '@/shared/components/alert';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardDialogImports } from '@/shared/components/dialog';
import { ZardInputComponent } from '@/shared/components/input';
import { ZardSwitchComponent } from '@/shared/components/switch';
import { ZardTooltipImports } from '@/shared/components/tooltip';
import { AppBadgeComponent } from '@/shared/ui/app-badge.component';
import { AppConfirmDeleteComponent } from '@/shared/ui/confirm-delete.component';
import { NotificationPreviewComponent } from '@/shared/ui/notification-preview.component';
import { SchemaChannelFormComponent } from '@/shared/ui/schema-channel-form.component';
import { getChannelIcon } from '@/shared/ui/ui-helpers';
import { AppViewSkeletonComponent } from '@/shared/ui/view-skeleton.component';

@Component({
  selector: 'app-channels-view',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    NgIcon,
    ZardButtonComponent,
    ZardDialogImports,
    ZardInputComponent,
    ZardSwitchComponent,
    ZardTooltipImports,
    ZardAlertComponent,
    AppBadgeComponent,
    AppConfirmDeleteComponent,
    AppViewSkeletonComponent,
    SchemaChannelFormComponent,
    NotificationPreviewComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideHash,
      lucideMail,
      lucidePencil,
      lucideSend,
      lucideWebhook,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!state.initialized()) {
      <app-view-skeleton variant="channels" />
    } @else {
      <div class="space-y-6">
      <!-- Header + Quick Provider Add Bar -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-lg font-semibold tracking-tight text-foreground">Notification Channels</h2>
          <p class="text-xs text-muted-foreground">
            Connect email, Slack workspaces, or webhook endpoints to receive matched alerts.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          @for (ct of state.channelTypes(); track ct.type) {
            <button
              z-button
              type="button"
              zType="outline"
              zSize="sm"
              (click)="openCreateChannel(ct)"
            >
              <ng-icon [name]="channelIcon(ct.type)" class="size-3.5" />
              <span>Add {{ ct.displayName }}</span>
            </button>
          }
        </div>
      </div>

      <!-- Compact Provider Status Strip -->
      <div class="grid divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        @for (ct of state.channelTypes(); track ct.type) {
          <div class="flex min-h-[92px] items-start justify-between gap-3 p-4">
            <div class="space-y-1 min-w-0">
              <div class="flex items-center gap-2">
                <ng-icon [name]="channelIcon(ct.type)" class="size-4 text-sky-500" />
                <span class="text-xs font-semibold text-foreground">{{ ct.displayName }}</span>
              </div>
              <p class="text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
                {{ ct.description }}
              </p>
            </div>
            <app-badge [tone]="ct.globallyEnabled ? 'success' : 'danger'" [dot]="true">
              {{ ct.globallyEnabled ? 'Ready' : 'Paused' }}
            </app-badge>
          </div>
        }
      </div>

      <!-- Configured Destinations Structured List -->
      <div class="space-y-2.5">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Configured Destinations ({{ state.channels().length }})
          </h3>
        </div>

        <div class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          @for (ch of state.channels(); track ch.id) {
            <div
              class="flex min-h-[68px] flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-subtle/80 dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between"
              [class.opacity-60]="!ch.isActive"
            >
              <div class="flex items-start gap-3 min-w-0">
                <div class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-subtle text-foreground">
                  <ng-icon [name]="channelIcon(ch.channelType)" class="size-4" />
                </div>

                <div class="min-w-0 space-y-0.5">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="truncate text-sm font-medium text-foreground">{{ ch.label }}</span>
                    <app-badge tone="neutral">{{ ch.channelType }}</app-badge>
                    <app-badge
                      [tone]="ch.config['deliveryMode'] === 'live' ? 'info' : 'neutral'"
                      [zTooltip]="
                        ch.config['deliveryMode'] === 'live'
                          ? 'Sends real outbound requests'
                          : 'Captures rendered preview locally without external credentials'
                      "
                    >
                      {{ ch.config['deliveryMode'] === 'live' ? 'Live' : 'Sandbox' }}
                    </app-badge>
                    @if (ch.config['simulateFailure'] === true) {
                      <app-badge tone="danger" [dot]="true">Simulating Errors</app-badge>
                    }
                  </div>
                  <p class="truncate font-mono text-xs text-muted-foreground">
                    {{ summarizeDestination(ch) }}
                  </p>
                  @if (ch.health; as h) {
                    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 font-mono text-[11px] text-muted-foreground">
                      <span class="tabular-nums">{{ h.activeRuleCount }} active {{ h.activeRuleCount === 1 ? 'rule' : 'rules' }}</span>
                      <span class="text-border">·</span>
                      @if (h.lastSentAt) {
                        <span class="text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {{ h.sentCount }} sent · last {{ h.lastSentAt | date: 'MMM d, HH:mm' }}
                        </span>
                      } @else {
                        <span>No deliveries yet</span>
                      }
                      @if (h.failedCount > 0) {
                        <span class="text-border">·</span>
                        <span class="text-rose-500 font-semibold tabular-nums">
                          {{ h.failedCount }} failed
                        </span>
                      }
                    </div>
                  }
                </div>
              </div>

              <div class="flex shrink-0 flex-wrap items-center gap-2 pl-11 sm:pl-0">
                <button
                  z-button
                  type="button"
                  zType="outline"
                  zSize="xs"
                  zTooltip="Send a verification test alert to inspect formatting & connectivity"
                  [zLoading]="testingChannelId() === ch.id"
                  (click)="sendTest(ch)"
                >
                  @if (testingChannelId() !== ch.id) {
                    <ng-icon name="lucideSend" class="size-3" />
                  }
                  Test
                </button>

                <button
                  z-button
                  type="button"
                  zType="ghost"
                  zSize="xs"
                  zTooltip="Edit channel credentials & delivery mode"
                  (click)="openEditChannel(ch)"
                >
                  <ng-icon name="lucidePencil" class="size-3" />
                  Configure
                </button>

                <span [zTooltip]="ch.isActive ? 'Pause deliveries to this channel' : 'Resume deliveries to this channel'">
                  <z-switch
                    [zId]="'ch-active-' + ch.id"
                    [zChecked]="ch.isActive"
                    (zCheckedChange)="toggleChannelActive(ch, $event)"
                  >
                    <span class="sr-only">Toggle {{ ch.label }}</span>
                  </z-switch>
                </span>

                <app-confirm-delete
                  [ariaLabel]="'Delete ' + ch.label"
                  [confirmLabel]="deleteConfirmLabel(ch)"
                  (confirmed)="deleteChannel(ch)"
                />
              </div>
            </div>
          }
        </div>
      </div>
      </div>
    }

    <!-- Zard UI Dialog: Schema-Driven Channel Configurator -->
    <z-dialog
      [(zVisible)]="configDrawerOpen"
      class="flex max-h-[90dvh] flex-col sm:max-w-lg"
    >
      <z-dialog-header>
        <z-dialog-title>
          {{ (editingChannelId() ? 'Configure ' : 'Add ') + (activeDescriptor()?.displayName ?? 'Channel') }}
        </z-dialog-title>
        <z-dialog-description>{{ activeDescriptor()?.description ?? '' }}</z-dialog-description>
      </z-dialog-header>

      <div class="scrollbar-thin -mx-4 flex-1 overflow-y-auto px-4 py-1">
        <form
          id="channel-config-form"
          class="space-y-5"
          (ngSubmit)="saveChannel()"
        >
          @if (generalError()) {
            <z-alert zType="destructive" zTitle="Validation Error" [zDescription]="generalError()!" />
          }

          <div class="space-y-1.5">
            <label for="channel-label" class="block text-xs font-medium text-foreground">
              Destination Name <span class="text-rose-500" aria-hidden="true">*</span>
            </label>
            <input
              z-input
              id="channel-label"
              name="channelLabel"
              type="text"
              required
              placeholder="e.g. #incident-response or Primary Work Email"
              [value]="channelLabel()"
              (input)="channelLabel.set($any($event.target).value)"
              [attr.aria-invalid]="fieldErrors()['label'] ? 'true' : null"
            />
            @if (fieldErrors()['label']) {
              <p role="alert" class="text-xs font-medium text-rose-500">{{ fieldErrors()['label'] }}</p>
            }
          </div>

          @if (activeDescriptor(); as desc) {
            <app-schema-channel-form
              [schema]="desc.configSchema"
              [value]="channelConfig()"
              [errors]="fieldErrors()"
              (valueChange)="channelConfig.set($event)"
            />
          }
        </form>
      </div>

      <z-dialog-footer>
        <button z-button type="button" zType="outline" zSize="sm" z-dialog-close>
          Cancel
        </button>
        <button
          z-button
          type="submit"
          form="channel-config-form"
          zSize="sm"
          [zLoading]="saving()"
        >
          {{ editingChannelId() ? 'Save Changes' : 'Add Destination' }}
        </button>
      </z-dialog-footer>
    </z-dialog>

    <!-- Zard UI Dialog: Test Delivery Output -->
    <z-dialog
      [(zVisible)]="testDrawerOpen"
      class="flex max-h-[90dvh] flex-col sm:max-w-xl"
    >
      <z-dialog-header>
        <z-dialog-title>Test Delivery Output</z-dialog-title>
        <z-dialog-description>{{ testSubtitle() }}</z-dialog-description>
      </z-dialog-header>

      <div class="scrollbar-thin -mx-4 flex-1 space-y-4 overflow-y-auto px-4 py-1">
        @if (lastTestResult(); as testRes) {
          @if (!testRes.result.success && testRes.result.error) {
            <z-alert
              zType="destructive"
              zTitle="Delivery Error"
              [zDescription]="testRes.result.error"
            />
          }
          <app-notification-preview [rendered]="testRes.result.rendered" />
        }
      </div>

      <z-dialog-footer>
        <button z-button type="button" zType="outline" zSize="sm" z-dialog-close>
          Done
        </button>
      </z-dialog-footer>
    </z-dialog>
  `,
})
export class ChannelsViewComponent {
  protected readonly state = inject(AppStateService);
  private readonly api = inject(AlertApiService);

  protected readonly configDrawerOpen = signal(false);
  protected readonly testDrawerOpen = signal(false);
  protected readonly editingChannelId = signal<string | null>(null);
  protected readonly activeChannelType = signal<string>('email');
  protected readonly channelLabel = signal('');
  protected readonly channelConfig = signal<Record<string, unknown>>({});
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly generalError = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly testingChannelId = signal<string | null>(null);
  protected readonly lastTestResult = signal<{ channelLabel: string; result: SendResult } | null>(
    null,
  );

  protected readonly activeDescriptor = computed(() =>
    this.state.channelTypes().find((c) => c.type === this.activeChannelType()),
  );

  protected readonly testSubtitle = computed(() => {
    const res = this.lastTestResult();
    if (!res) return '';
    return `${res.channelLabel} · ${res.result.success ? 'Delivered (' + res.result.mode + ')' : 'Failed'}`;
  });

  protected readonly channelIcon = getChannelIcon;

  protected deleteConfirmLabel(ch: UserChannel): string {
    const count = ch.health?.activeRuleCount ?? 0;
    return count > 0 ? `Delete (${count} ${count === 1 ? 'rule' : 'rules'})` : 'Confirm';
  }

  protected summarizeDestination(ch: UserChannel): string {
    if (ch.channelType === 'email') return String(ch.config['recipientEmail'] ?? '');
    if (ch.channelType === 'slack') {
      return `${ch.config['channelName'] ?? ''} · ${ch.config['webhookUrl'] ?? ''}`;
    }
    return String(ch.config['endpointUrl'] ?? '');
  }

  protected openCreateChannel(descriptor: ChannelTypeWithStatus): void {
    this.editingChannelId.set(null);
    this.activeChannelType.set(descriptor.type);
    this.channelLabel.set('');
    const defaults: Record<string, unknown> = {};
    for (const field of descriptor.configSchema) {
      if (field.defaultValue !== undefined) {
        defaults[field.key] = field.defaultValue;
      }
    }
    this.channelConfig.set(defaults);
    this.fieldErrors.set({});
    this.generalError.set(null);
    this.configDrawerOpen.set(true);
  }

  protected openEditChannel(channel: UserChannel): void {
    this.editingChannelId.set(channel.id);
    this.activeChannelType.set(channel.channelType);
    this.channelLabel.set(channel.label);
    this.channelConfig.set({ ...channel.config });
    this.fieldErrors.set({});
    this.generalError.set(null);
    this.configDrawerOpen.set(true);
  }

  protected closeModal(): void {
    this.configDrawerOpen.set(false);
  }

  protected async saveChannel(): Promise<void> {
    this.saving.set(true);
    this.fieldErrors.set({});
    this.generalError.set(null);

    try {
      const id = this.editingChannelId();
      if (id) {
        await firstValueFrom(
          this.api.updateChannel(id, {
            label: this.channelLabel(),
            config: this.channelConfig(),
          }),
        );
        this.state.notify('success', `Updated "${this.channelLabel()}".`);
      } else {
        await firstValueFrom(
          this.api.createChannel({
            channelType: this.activeChannelType(),
            label: this.channelLabel(),
            config: this.channelConfig(),
          }),
        );
        this.state.notify('success', `Added "${this.channelLabel()}".`);
      }
      await this.state.refreshAll();
      this.closeModal();
    } catch (err: unknown) {
      const payload = (err as { error?: { message?: string; errors?: Record<string, string> } })
        ?.error;
      if (payload?.errors) {
        this.fieldErrors.set(payload.errors);
      }
      this.generalError.set(payload?.message ?? 'Channel configuration validation failed.');
    } finally {
      this.saving.set(false);
    }
  }

  protected async toggleChannelActive(ch: UserChannel, isActive: boolean): Promise<void> {
    try {
      await firstValueFrom(this.api.updateChannel(ch.id, { isActive }));
      await this.state.refreshAll();
      this.state.notify('info', `"${ch.label}" ${isActive ? 'enabled' : 'paused'}.`);
    } catch {
      this.state.notify('error', 'Failed to update channel state.');
    }
  }

  protected async deleteChannel(ch: UserChannel): Promise<void> {
    try {
      await firstValueFrom(this.api.deleteChannel(ch.id));
      await this.state.refreshAll();
      this.state.notify('info', `Deleted "${ch.label}".`);
    } catch {
      this.state.notify('error', 'Failed to delete channel.');
    }
  }

  protected async sendTest(ch: UserChannel): Promise<void> {
    this.testingChannelId.set(ch.id);
    try {
      const result = await firstValueFrom(this.api.testChannel(ch.id));
      this.lastTestResult.set({ channelLabel: ch.label, result });
      this.testDrawerOpen.set(true);
      this.state.notify(
        result.success ? 'success' : 'error',
        result.success
          ? `Test alert dispatched to "${ch.label}".`
          : `Test failed: ${result.error}`,
      );
    } catch {
      this.state.notify('error', 'Could not send test notification.');
    } finally {
      this.testingChannelId.set(null);
    }
  }
}
