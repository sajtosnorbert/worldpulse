import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ChannelConfigField } from '@/core/models/alert.models';
import { ZardSwitchComponent } from '@/shared/components/switch';

/**
 * Schema-driven dynamic form renderer for Notification Channels.
 * Automatically renders inputs & validation from backend ChannelConfigField descriptors.
 */
@Component({
  selector: 'app-schema-channel-form',
  standalone: true,
  imports: [ZardSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      @for (field of schema(); track field.key) {
        <div class="space-y-1.5">
          @if (field.type === 'boolean') {
            <div class="flex items-start justify-between gap-4 rounded-lg border border-border bg-surface-subtle p-3">
              <div class="space-y-0.5">
                <label [for]="'ch-field-' + field.key" class="text-xs font-medium text-foreground">
                  {{ field.label }}
                </label>
                @if (field.helpText) {
                  <p [id]="'ch-help-' + field.key" class="text-[11px] text-muted-foreground">
                    {{ field.helpText }}
                  </p>
                }
              </div>
              <z-switch
                [zId]="'ch-field-' + field.key"
                [zChecked]="getBooleanValue(field.key, field.defaultValue)"
                (zCheckedChange)="onFieldChange(field.key, $event)"
              >
                <span class="sr-only">{{ field.label }}</span>
              </z-switch>
            </div>
          } @else {
            <label
              [for]="'ch-field-' + field.key"
              class="block text-xs font-medium text-foreground"
            >
              {{ field.label }}
              @if (field.required) {
                <span class="text-rose-500" aria-hidden="true">*</span>
              }
            </label>

            @if (field.type === 'select') {
              <select
                [id]="'ch-field-' + field.key"
                [name]="field.key"
                [required]="field.required"
                [value]="getStringValue(field.key, field.defaultValue)"
                [attr.aria-invalid]="errors()[field.key] ? 'true' : null"
                [attr.aria-describedby]="describedBy(field)"
                (change)="onSelectChange(field.key, $event)"
                class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              >
                @for (opt of field.options ?? []; track opt.value) {
                  <option [value]="opt.value">{{ opt.label }}</option>
                }
              </select>
            } @else {
              <input
                [id]="'ch-field-' + field.key"
                [name]="field.key"
                [type]="field.type"
                [required]="field.required"
                [placeholder]="field.placeholder ?? ''"
                [value]="getStringValue(field.key, field.defaultValue)"
                [attr.autocomplete]="field.type === 'email' ? 'email' : field.type === 'url' ? 'url' : 'off'"
                autocorrect="off"
                autocapitalize="none"
                spellcheck="false"
                [attr.aria-invalid]="errors()[field.key] ? 'true' : null"
                [attr.aria-describedby]="describedBy(field)"
                (input)="onTextChange(field.key, $event)"
                class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 aria-[invalid=true]:border-rose-500 aria-[invalid=true]:ring-rose-500/20"
                [class.font-mono]="field.type === 'url' || field.type === 'email'"
              />
            }

            @if (field.helpText) {
              <p [id]="'ch-help-' + field.key" class="text-[11px] text-muted-foreground">
                {{ field.helpText }}
              </p>
            }

            @if (errors()[field.key]) {
              <p
                [id]="'ch-err-' + field.key"
                role="alert"
                class="text-xs font-medium text-rose-500"
              >
                {{ errors()[field.key] }}
              </p>
            }
          }
        </div>
      }
    </div>
  `,
})
export class SchemaChannelFormComponent {
  readonly schema = input.required<ChannelConfigField[]>();
  readonly value = input.required<Record<string, unknown>>();
  readonly errors = input<Record<string, string>>({});
  readonly valueChange = output<Record<string, unknown>>();

  protected getStringValue(key: string, defaultValue?: string | boolean): string {
    const current = this.value()[key];
    if (current !== undefined && current !== null) {
      return String(current);
    }
    return defaultValue !== undefined ? String(defaultValue) : '';
  }

  protected getBooleanValue(key: string, defaultValue?: string | boolean): boolean {
    const current = this.value()[key];
    if (typeof current === 'boolean') return current;
    return typeof defaultValue === 'boolean' ? defaultValue : false;
  }

  protected describedBy(field: ChannelConfigField): string | null {
    const ids: string[] = [];
    if (field.helpText) ids.push(`ch-help-${field.key}`);
    if (this.errors()[field.key]) ids.push(`ch-err-${field.key}`);
    return ids.length > 0 ? ids.join(' ') : null;
  }

  protected onTextChange(key: string, event: Event): void {
    const target = event.target as HTMLInputElement;
    this.onFieldChange(key, target.value);
  }

  protected onSelectChange(key: string, event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.onFieldChange(key, target.value);
  }

  protected onFieldChange(key: string, nextVal: unknown): void {
    this.valueChange.emit({
      ...this.value(),
      [key]: nextVal,
    });
  }
}
