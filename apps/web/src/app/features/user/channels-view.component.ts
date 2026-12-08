import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideHash,
  lucideMail,
  lucidePencil,
  lucidePlus,
  lucideSend,
  lucideTrash2,
  lucideWebhook,
  lucideX,
} from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import {
  ChannelTypeWithStatus,
  SendResult,
  UserChannel,
} from '@/core/models/alert.models';
import { AlertApiService } from '@/core/services/alert-api.service';
import { AppStateService } from '@/core/services/app-state.service';
import { ZardAlertComponent } from '@/shared/components/alert';
import { ZardBadgeComponent } from '@/shared/components/badge';
import { ZardButtonComponent } from '@/shared/components/button';
import { ZardCardComponent } from '@/shared/components/card';
import { ZardSwitchComponent } from '@/shared/components/switch';
import { NotificationPreviewComponent } from '@/shared/ui/notification-preview.component';
import { SchemaChannelFormComponent } from '@/shared/ui/schema-channel-form.component';

@Component({
  selector: 'app-channels-view',
  standalone: true,
  imports: [
    FormsModule,
    NgIcon,
    ZardButtonComponent,
    ZardBadgeComponent,
    ZardCardComponent,
    ZardSwitchComponent,
    ZardAlertComponent,
    SchemaChannelFormComponent,
    NotificationPreviewComponent,
  ],
  viewProviders: [
    provideIcons({
      lucideHash,
      lucideMail,
      lucidePencil,
      lucidePlus,
      lucideSend,
      lucideTrash2,
      lucideWebhook,
      lucideX,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-semibold tracking-tight text-slate-900">Notification Channels</h2>
        <p class="text-sm text-slate-500">
          Channel forms are dynamically rendered from backend adapter schemas — adding future channels (SMS, Teams, PagerDuty) requires zero UI form rewrites.
        </p>
      </div>

      <!-- Available Pluggable Channel Adapters -->
      <div class="grid gap-4 md:grid-cols-3">
        @for (ct of state.channelTypes(); track ct.type) {
          <z-card class="p-4 flex h-full flex-col justify-between gap-3">
            <div class="space-y-2 flex-1">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
                    <ng-icon [name]="channelIcon(ct.type)" />
                  </span>
                  <h3 class="font-semibold text-slate-900">{{ ct.displayName }}</h3>
                </div>
                <z-badge [zType]="ct.globallyEnabled ? 'secondary' : 'destructive'">
                  {{ ct.globallyEnabled ? 'Enabled' : 'Kill-Switched Off' }}
                </z-badge>
              </div>
              <p class="text-xs leading-relaxed text-slate-500">{{ ct.description }}</p>
              <div class="text-[11px] font-mono text-slate-400">
                Schema fields: {{ ct.configSchema.length }} · type="{{ ct.type }}"
              </div>
            </div>
            <button
              z-button
              type="button"
              zType="outline"
              zSize="sm"
              class="w-full"
              (click)="openCreateChannel(ct)"
            >
              <ng-icon name="lucidePlus" />
              Add {{ ct.displayName }} Destination
            </button>
          </z-card>
        }
      </div>

      <!-- Configured User Channels -->
      <div class="space-y-3">
        <h3 class="text-base font-semibold text-slate-900">
          Your Configured Destinations ({{ state.channels().length }})
        </h3>

        <div class="grid gap-4 lg:grid-cols-2">
          @for (ch of state.channels(); track ch.id) {
            <z-card class="p-5 space-y-4">
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0">
                  <span class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
                    <ng-icon [name]="channelIcon(ch.channelType)" />
                  </span>
                  <div class="min-w-0 space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <h4 class="font-semibold text-slate-900 truncate">{{ ch.label }}</h4>
                      <z-badge zType="outline">{{ ch.channelType.toUpperCase() }}</z-badge>
                      <z-badge zType="secondary">
                        {{ ch.config['deliveryMode'] === 'live' ? 'Live Mode' : 'Sandbox Preview' }}
                      </z-badge>
                    </div>
                    <p class="text-xs font-mono text-slate-500 truncate">
                      {{ summarizeDestination(ch) }}
                    </p>
                  </div>
                </div>
                <z-switch
                  [zId]="'ch-active-' + ch.id"
                  [zChecked]="ch.isActive"
                  (zCheckedChange)="toggleChannelActive(ch, $event)"
                >
                  <span class="sr-only">Toggle {{ ch.label }}</span>
                </z-switch>
              </div>

              @if (ch.config['simulateFailure'] === true) {
                <z-alert
                  zType="destructive"
                  zTitle="Failure Simulation Enabled"
                  zDescription="Deliveries to this channel will intentionally fail so you can test Admin Retry recovery."
                />
              }

              <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <button
                  z-button
                  type="button"
                  zType="secondary"
                  zSize="sm"
                  [zLoading]="testingChannelId() === ch.id"
                  (click)="sendTest(ch)"
                >
                  <ng-icon name="lucideSend" />
                  Send Test Alert
                </button>

                <div class="flex items-center gap-1.5">
                  <button
                    z-button
                    type="button"
                    zType="outline"
                    zSize="sm"
                    (click)="openEditChannel(ch)"
                  >
                    <ng-icon name="lucidePencil" />
                    Configure
                  </button>
                  @if (confirmDeleteId() === ch.id) {
                    <button
                      z-button
                      type="button"
                      zType="ghost"
                      zSize="sm"
                      (click)="confirmDeleteId.set(null)"
                    >
                      Cancel
                    </button>
                    <button
                      z-button
                      type="button"
                      zType="destructive"
                      zSize="sm"
                      (click)="deleteChannel(ch)"
                    >
                      Confirm Delete
                    </button>
                  } @else {
                    <button
                      z-button
                      type="button"
                      zType="destructive"
                      zSize="sm"
                      (click)="confirmDeleteId.set(ch.id)"
                    >
                      <ng-icon name="lucideTrash2" />
                      Delete
                    </button>
                  }
                </div>
              </div>
            </z-card>
          }
        </div>
      </div>

      <!-- Inline Test Result Preview -->
      @if (lastTestResult(); as testRes) {
        <z-card class="p-5 space-y-3 border-indigo-200 bg-indigo-50/30">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-semibold text-slate-900">
                Test Notification Output — {{ testRes.channelLabel }}
              </h3>
              <p class="text-xs text-slate-500">
                Status:
                <span [class]="testRes.result.success ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'">
                  {{ testRes.result.success ? 'Delivered (' + testRes.result.mode + ')' : 'Failed: ' + testRes.result.error }}
                </span>
              </p>
            </div>
            <button z-button type="button" zType="ghost" zSize="sm" (click)="lastTestResult.set(null)">
              Dismiss
            </button>
          </div>
          <app-notification-preview [rendered]="testRes.result.rendered" />
        </z-card>
      }
    </div>

    <!-- Native Modal <dialog>: Schema-Driven Channel Configurator -->
    <dialog #channelDialog aria-labelledby="channel-modal-title">
      <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div>
          <h1 id="channel-modal-title" class="text-lg font-semibold text-slate-900">
            {{ editingChannelId() ? 'Edit' : 'Add' }} {{ activeDescriptor()?.displayName }} Channel
          </h1>
          <p class="text-xs text-slate-500">
            Form controls generated dynamically from the backend adapter's JSON configSchema.
          </p>
        </div>
        <button
          z-button
          type="button"
          zType="ghost"
          zSize="icon-sm"
          aria-label="Close channel configurator"
          (click)="closeModal()"
        >
          <ng-icon name="lucideX" />
        </button>
      </div>

      <form class="space-y-5 p-6 max-h-[75dvh] overflow-y-auto" (ngSubmit)="saveChannel()">
        @if (generalError()) {
          <z-alert zType="destructive" zTitle="Validation Error" [zDescription]="generalError()!" />
        }

        <div class="space-y-1.5">
          <label for="channel-label" class="block text-sm font-medium text-slate-800">
            Destination Label <span class="text-red-600" aria-hidden="true">*</span>
          </label>
          <input
            id="channel-label"
            type="text"
            required
            autofocus
            placeholder="e.g. #incident-response or Personal Email"
            [value]="channelLabel()"
            (input)="channelLabel.set($any($event.target).value)"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />
          @if (fieldErrors()['label']) {
            <p role="alert" class="text-xs font-medium text-red-600">{{ fieldErrors()['label'] }}</p>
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

        <div class="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <button z-button type="button" zType="outline" (click)="closeModal()">Cancel</button>
          <button z-button type="submit" [zLoading]="saving()">
            {{ editingChannelId() ? 'Save Channel' : 'Create Channel' }}
          </button>
        </div>
      </form>
    </dialog>
  `,
})
export class ChannelsViewComponent {
  protected readonly state = inject(AppStateService);
  private readonly api = inject(AlertApiService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('channelDialog');

  protected readonly editingChannelId = signal<string | null>(null);
  protected readonly confirmDeleteId = signal<string | null>(null);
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

  protected channelIcon(type: string): string {
    switch (type) {
      case 'email':
        return 'lucideMail';
      case 'slack':
        return 'lucideHash';
      default:
        return 'lucideWebhook';
    }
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
    this.dialogRef()?.nativeElement.showModal();
  }

  protected openEditChannel(channel: UserChannel): void {
    this.editingChannelId.set(channel.id);
    this.activeChannelType.set(channel.channelType);
    this.channelLabel.set(channel.label);
    this.channelConfig.set({ ...channel.config });
    this.fieldErrors.set({});
    this.generalError.set(null);
    this.dialogRef()?.nativeElement.showModal();
  }

  protected closeModal(): void {
    this.dialogRef()?.nativeElement.close();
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
        this.state.notify('success', `Updated channel "${this.channelLabel()}".`);
      } else {
        await firstValueFrom(
          this.api.createChannel({
            channelType: this.activeChannelType(),
            label: this.channelLabel(),
            config: this.channelConfig(),
          }),
        );
        this.state.notify('success', `Added channel "${this.channelLabel()}".`);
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
      this.state.notify('info', `Channel "${ch.label}" ${isActive ? 'enabled' : 'paused'}.`);
    } catch {
      this.state.notify('error', 'Failed to update channel state.');
    }
  }

  protected async deleteChannel(ch: UserChannel): Promise<void> {
    try {
      await firstValueFrom(this.api.deleteChannel(ch.id));
      this.confirmDeleteId.set(null);
      await this.state.refreshAll();
      this.state.notify('info', `Deleted channel "${ch.label}".`);
    } catch {
      this.state.notify('error', 'Failed to delete channel.');
    }
  }

  protected async sendTest(ch: UserChannel): Promise<void> {
    this.testingChannelId.set(ch.id);
    try {
      const result = await firstValueFrom(this.api.testChannel(ch.id));
      this.lastTestResult.set({ channelLabel: ch.label, result });
      this.state.notify(
        result.success ? 'success' : 'error',
        result.success
          ? `Test notification rendered for "${ch.label}".`
          : `Test failed: ${result.error}`,
      );
    } catch {
      this.state.notify('error', 'Could not send test notification.');
    } finally {
      this.testingChannelId.set(null);
    }
  }
}
