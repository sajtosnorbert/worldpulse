import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ChannelConfigField } from '@world-alert/shared';
import { ZardInputComponent } from '@/shared/components/input';
import { ZardSelectImports } from '@/shared/components/select';
import { ZardSwitchComponent } from '@/shared/components/switch';
import { extractSingleSelectValue } from './ui-helpers';

/**
 * Schema-driven dynamic form renderer for Notification Channels.
 * Uses Zard UI input, select, and switch components uniformly.
 */
@Component({
  selector: 'app-schema-channel-form',
  standalone: true,
  imports: [ZardInputComponent, ZardSelectImports, ZardSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      @for (field of schema(); track field.key) {
        <div class="space-y-1.5">
          @if (field.type === 'boolean') {
            <div class="flex items-start justify-between gap-4 rounded-lg border border-border bg-surface-subtle p-3">
              <div class="space-y-0.5">
                <label [for]="'ch-field-' + field.key" class="cursor-pointer text-xs font-medium text-foreground">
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
            @if (field.type === 'select') {
              <span
                [id]="'ch-field-label-' + field.key"
                class="block text-xs font-medium text-foreground"
              >
                {{ field.label }}
                @if (field.required) {
                  <span class="text-rose-500" aria-hidden="true">*</span>
                }
              </span>
              <z-select
                [id]="'ch-field-' + field.key"
                [attr.aria-labelledby]="'ch-field-label-' + field.key"
                class="w-full"
                [zValue]="getStringValue(field.key, field.defaultValue)"
                [zInvalid]="!!errors()[field.key]"
                [zPlaceholder]="'Select ' + field.label"
                (zSelectionChange)="onSelectValueChange(field.key, $event)"
              >
                @for (opt of field.options ?? []; track opt.value) {
                  <z-select-item [zValue]="opt.value">{{ opt.label }}</z-select-item>
                }
              </z-select>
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
              <input
                z-input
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
                [class]="field.type === 'url' || field.type === 'email' ? 'font-mono' : ''"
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

  protected onSelectValueChange(key: string, nextVal: string | string[]): void {
    this.onFieldChange(key, extractSingleSelectValue(nextVal));
  }

  protected onFieldChange(key: string, nextVal: unknown): void {
    this.valueChange.emit({
      ...this.value(),
      [key]: nextVal,
    });
  }
}
