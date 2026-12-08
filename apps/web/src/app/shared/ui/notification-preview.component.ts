import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { RenderedNotification } from '@world-alert/shared';
import { ZardButtonComponent } from '@/shared/components/button';
import { AppBadgeComponent } from './app-badge.component';
import { safeExternalUrl } from './ui-helpers';

interface SlackBlock {
  type: string;
  text?: { type: string; text: string };
  elements?: Array<{ type: string; text?: string | { text: string }; url?: string }>;
}

@Component({
  selector: 'app-notification-preview',
  standalone: true,
  imports: [JsonPipe, ZardButtonComponent, AppBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!rendered()) {
      <div class="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        No rendered notification payload available.
      </div>
    } @else {
      @switch (rendered()!.format) {
        @case ('email') {
          <!-- Theme-aligned email message preview frame (adapts to Light & Dark mode) -->
          <div class="overflow-hidden rounded-lg border border-border bg-card text-foreground shadow-xs dark:bg-background/60">
            <div class="border-b border-border bg-surface-subtle px-4 py-3 text-xs text-muted-foreground space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Email Message
                </span>
                <app-badge tone="neutral">MIME / HTML</app-badge>
              </div>
              <div class="grid grid-cols-[44px_1fr] gap-y-0.5 pt-1 text-[11px]">
                <span class="text-muted-foreground/80">From</span>
                <span class="font-mono text-foreground/90">{{ emailPayload().from }}</span>
                <span class="text-muted-foreground/80">To</span>
                <span class="font-mono text-foreground/90">{{ emailPayload().to }}</span>
              </div>
              <div class="pt-1.5 text-sm font-semibold text-foreground">
                {{ emailPayload().subject }}
              </div>
            </div>

            <div class="p-4 space-y-3.5 text-sm text-foreground/90">
              <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono text-muted-foreground">
                <span class="rounded border border-border bg-surface-subtle px-2 py-0.5 text-foreground/90">
                  {{ emailPayload().ruleName }}
                </span>
                <span>·</span>
                <span>{{ emailPayload().region }}</span>
              </div>

              <p class="leading-relaxed text-foreground/85">{{ emailPayload().summary }}</p>

              @if (emailMetrics().length > 0) {
                <div class="rounded-md border border-border bg-surface-subtle p-3">
                  <div class="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Telemetry
                  </div>
                  <dl class="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                    @for (entry of emailMetrics(); track entry.key) {
                      <div>
                        <dt class="text-[11px] text-muted-foreground">{{ entry.key }}</dt>
                        <dd class="font-mono font-semibold tabular-nums text-foreground">{{ entry.value }}</dd>
                      </div>
                    }
                  </dl>
                </div>
              }

              @if (safeUrl(emailPayload().url); as emailUrl) {
                <div class="pt-1">
                  <a
                    z-button
                    zSize="sm"
                    [href]="emailUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Source Event ↗
                  </a>
                </div>
              }
            </div>
          </div>
        }

        @case ('slack_blocks') {
          <!-- Theme-aligned Slack Block Kit Frame (adapts to Light & Dark mode) -->
          <div class="overflow-hidden rounded-lg border border-border bg-card text-foreground shadow-xs dark:bg-background/60">
            <div class="flex items-center justify-between border-b border-border bg-surface-subtle px-4 py-2.5 text-xs">
              <span class="font-semibold text-foreground">{{ slackPayload().channel }}</span>
              <app-badge tone="neutral">Block Kit</app-badge>
            </div>
            <div class="flex gap-3 p-4">
              <div class="flex size-8 shrink-0 items-center justify-center rounded-md bg-sky-500/15 font-mono text-xs font-bold text-sky-600 ring-1 ring-sky-500/30 dark:bg-sky-500/20 dark:text-sky-400">
                WP
              </div>
              <div class="min-w-0 flex-1 space-y-2 border-l-2 border-sky-500 pl-3">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-foreground">{{ slackPayload().username }}</span>
                  <app-badge tone="neutral">APP</app-badge>
                </div>

                @for (block of slackBlocks(); track $index) {
                  @if (block.type === 'header' && block.text) {
                    <div class="text-sm font-semibold leading-snug text-foreground">
                      {{ block.text.text }}
                    </div>
                  }
                  @if (block.type === 'section' && block.text) {
                    <p class="text-[13px] leading-relaxed text-foreground/85">
                      {{ block.text.text }}
                    </p>
                  }
                  @if (block.type === 'context' && block.elements) {
                    <div class="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-muted-foreground">
                      @for (el of block.elements; track $index) {
                        <span>{{ formatMrkdwn(el.text) }}</span>
                      }
                    </div>
                  }
                  @if (block.type === 'actions' && block.elements) {
                    <div class="flex flex-wrap gap-2 pt-1">
                      @for (el of block.elements; track $index) {
                        @if (safeUrl(el.url); as actionUrl) {
                          <a
                            z-button
                            zType="outline"
                            zSize="xs"
                            [href]="actionUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {{ getActionText(el.text) }} ↗
                          </a>
                        }
                      }
                    </div>
                  }
                }
              </div>
            </div>
          </div>
        }

        @default {
          <!-- Theme-aligned Webhook JSON Frame (adapts to Light & Dark mode) -->
          <div class="overflow-hidden rounded-lg border border-border bg-card text-foreground shadow-xs dark:bg-background/60">
            <div class="flex items-center justify-between gap-2 border-b border-border bg-surface-subtle px-3.5 py-2 text-xs">
              <span class="truncate font-mono text-emerald-700 dark:text-emerald-400">{{ rendered()!.previewText }}</span>
              <app-badge tone="neutral">JSON</app-badge>
            </div>
            <pre class="max-h-72 overflow-auto p-4 font-mono text-xs leading-relaxed text-foreground/90">{{ rendered()!.payload | json }}</pre>
          </div>
        }
      }
    }
  `,
})
export class NotificationPreviewComponent {
  readonly rendered = input<RenderedNotification | null>(null);

  protected readonly emailPayload = computed(() => {
    const p = (this.rendered()?.payload ?? {}) as Record<string, unknown>;
    return {
      to: String(p['to'] ?? ''),
      from: String(p['from'] ?? 'alerts@worldpulse.local'),
      subject: String(p['subject'] ?? this.rendered()?.subject ?? ''),
      ruleName: String(p['ruleName'] ?? ''),
      region: String(p['region'] ?? 'Global'),
      summary: String(p['summary'] ?? ''),
      url: typeof p['url'] === 'string' ? p['url'] : null,
      metrics: (p['metrics'] as Record<string, unknown> | undefined) ?? {},
    };
  });

  protected readonly emailMetrics = computed(() => {
    const m = this.emailPayload().metrics;
    return Object.entries(m)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([key, value]) => ({ key, value: String(value) }));
  });

  protected readonly slackPayload = computed(() => {
    const p = (this.rendered()?.payload ?? {}) as Record<string, unknown>;
    return {
      channel: String(p['channel'] ?? '#alerts'),
      username: String(p['username'] ?? 'WorldPulse Alerts'),
      blocks: (Array.isArray(p['blocks']) ? p['blocks'] : []) as SlackBlock[],
    };
  });

  protected readonly slackBlocks = computed(() => this.slackPayload().blocks);

  protected readonly safeUrl = safeExternalUrl;

  protected formatMrkdwn(text: string | { text: string } | undefined): string {
    const raw = typeof text === 'string' ? text : text?.text ?? '';
    return raw.replace(/\*/g, '');
  }

  protected getActionText(text: string | { text: string } | undefined): string {
    return typeof text === 'string' ? text : text?.text ?? 'Open';
  }
}
