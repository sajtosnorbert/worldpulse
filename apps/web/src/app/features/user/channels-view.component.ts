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
import { ZardButtonComponent } from '@/shared/components/button';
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
          <div class="flex items-start justify-between gap-3 p-4">
            <div class="space-y-1 min-w-0">
              <div class="flex items-center gap-2">
                <ng-icon [name]="channelIcon(ct.type)" class="size-4 text-sky-500" />
                <span class="text-xs font-semibold text-foreground">{{ ct.displayName }}</span>
              </div>
              <p class="text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
                {{ ct.description }}
              </p>
            </div>
            <span
              class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium"
              [class]="
                ct.globallyEnabled
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              "
            >
              <span
                class="size-1.5 rounded-full"
                [class]="ct.globallyEnabled ? 'bg-emerald-500' : 'bg-rose-500'"
              ></span>
              {{ ct.globallyEnabled ? 'Ready' : 'Paused' }}
            </span>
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
              class="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-subtle/70 sm:flex-row sm:items-center sm:justify-between"
              [class.opacity-60]="!ch.isActive"
            >
              <div class="flex items-start gap-3 min-w-0">
                <div class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-subtle text-foreground">
                  <ng-icon [name]="channelIcon(ch.channelType)" class="size-4" />
                </div>

                <div class="min-w-0 space-y-0.5">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="truncate text-sm font-medium text-foreground">{{ ch.label }}</span>
                    <span class="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                      {{ ch.channelType }}
                    </span>
                    <span class="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {{ ch.config['deliveryMode'] === 'live' ? 'Live' : 'Sandbox' }}
                    </span>
                    @if (ch.config['simulateFailure'] === true) {
                      <span class="rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-rose-500">
                        Simulating Errors
                      </span>
                    }
                  </div>
                  <p class="truncate font-mono text-xs text-muted-foreground">
                    {{ summarizeDestination(ch) }}
                  </p>
                </div>
              </div>

              <div class="flex shrink-0 flex-wrap items-center gap-2 pl-11 sm:pl-0">
                <button
                  z-button
                  type="button"
                  zType="outline"
                  zSize="xs"
                  [zLoading]="testingChannelId() === ch.id"
                  (click)="sendTest(ch)"
                >
                  <ng-icon name="lucideSend" class="size-3" />
                  Test
                </button>

                <button
                  z-button
                  type="button"
                  zType="ghost"
                  zSize="xs"
                  (click)="openEditChannel(ch)"
                >
                  <ng-icon name="lucidePencil" class="size-3" />
                  Configure
                </button>

                <z-switch
                  [zId]="'ch-active-' + ch.id"
                  [zChecked]="ch.isActive"
                  (zCheckedChange)="toggleChannelActive(ch, $event)"
                >
                  <span class="sr-only">Toggle {{ ch.label }}</span>
                </z-switch>

                @if (confirmDeleteId() === ch.id) {
                  <button
                    z-button
                    type="button"
                    zType="ghost"
                    zSize="xs"
                    (click)="confirmDeleteId.set(null)"
                  >
                    Cancel
                  </button>
                  <button
                    z-button
                    type="button"
                    zType="destructive"
                    zSize="xs"
                    (click)="deleteChannel(ch)"
                  >
                    Confirm
                  </button>
                } @else {
                  <button
                    z-button
                    type="button"
                    zType="ghost"
                    zSize="icon-sm"
                    [attr.aria-label]="'Delete ' + ch.label"
                    (click)="confirmDeleteId.set(ch.id)"
                    class="text-muted-foreground hover:text-rose-500"
                  >
                    <ng-icon name="lucideTrash2" class="size-3.5" />
                  </button>
                }
              </div>
            </div>
          }
        </div>
      </div>
    </div>

    <!-- Slide-Over Drawer: Schema-Driven Channel Configurator -->
    <dialog
      #channelDialog
      class="drawer-right drawer-sm"
      aria-labelledby="channel-modal-title"
    >
      <div class="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
        <div class="flex items-center gap-2.5">
          <div class="flex size-8 items-center justify-center rounded-md border border-border bg-surface-subtle text-sky-500">
            <ng-icon [name]="channelIcon(activeChannelType())" class="size-4" />
          </div>
          <div>
            <h1 id="channel-modal-title" class="text-base font-semibold text-foreground">
              {{ editingChannelId() ? 'Configure' : 'Add' }} {{ activeDescriptor()?.displayName }}
            </h1>
            <p class="text-xs text-muted-foreground">
              {{ activeDescriptor()?.description }}
            </p>
          </div>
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

      <form
        id="channel-config-form"
        class="flex-1 space-y-5 overflow-y-auto px-6 py-5"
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
            id="channel-label"
            name="channelLabel"
            type="text"
            required
            autofocus
            placeholder="e.g. #incident-response or Primary Work Email"
            [value]="channelLabel()"
            (input)="channelLabel.set($any($event.target).value)"
            class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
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

      <div class="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-card px-6 py-3.5">
        <button z-button type="button" zType="outline" zSize="sm" (click)="closeModal()">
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
      </div>
    </dialog>

    <!-- Slide-Over Drawer: Test Delivery Preview -->
    <dialog
      #testPreviewDialog
      class="drawer-right drawer-sm"
      aria-labelledby="test-preview-title"
    >
      <div class="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 id="test-preview-title" class="text-base font-semibold text-foreground">
            Test Delivery Output
          </h1>
          @if (lastTestResult(); as testRes) {
            <p class="text-xs text-muted-foreground">
              {{ testRes.channelLabel }} ·
              <span
                class="font-medium"
                [class]="testRes.result.success ? 'text-emerald-500' : 'text-rose-500'"
              >
                {{ testRes.result.success ? 'Delivered (' + testRes.result.mode + ')' : 'Failed' }}
              </span>
            </p>
          }
        </div>
        <button
          z-button
          type="button"
          zType="ghost"
          zSize="icon-sm"
          aria-label="Close test preview"
          (click)="closeTestPreview()"
        >
          <ng-icon name="lucideX" />
        </button>
      </div>

      <div class="flex-1 space-y-4 overflow-y-auto p-6">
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

      <div class="flex shrink-0 justify-end border-t border-border bg-card px-6 py-3.5">
        <button z-button type="button" zType="outline" zSize="sm" (click)="closeTestPreview()">
          Done
        </button>
      </div>
    </dialog>
  `,
})
export class ChannelsViewComponent {
  protected readonly state = inject(AppStateService);
  private readonly api = inject(AlertApiService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('channelDialog');
  private readonly testPreviewRef = viewChild<ElementRef<HTMLDialogElement>>('testPreviewDialog');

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

  protected closeTestPreview(): void {
    this.testPreviewRef()?.nativeElement.close();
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
      this.confirmDeleteId.set(null);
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
      this.testPreviewRef()?.nativeElement.showModal();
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
