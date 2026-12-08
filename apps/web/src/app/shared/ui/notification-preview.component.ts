import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RenderedNotification } from '@/core/models/alert.models';
import { ZardBadgeComponent } from '@/shared/components/badge';

interface SlackBlock {
  type: string;
  text?: { type: string; text: string };
  elements?: Array<{ type: string; text?: string | { text: string }; url?: string }>;
}

@Component({
  selector: 'app-notification-preview',
  standalone: true,
  imports: [JsonPipe, ZardBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!rendered()) {
      <div class="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
        No rendered notification payload available.
      </div>
    } @else {
      @switch (rendered()!.format) {
        @case ('email') {
          <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div class="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-slate-800">Email Preview (Sandbox Capture)</span>
                <z-badge zType="outline">SMTP / HTML</z-badge>
              </div>
              <div><span class="font-medium text-slate-500">From:</span> {{ emailPayload().from }}</div>
              <div><span class="font-medium text-slate-500">To:</span> {{ emailPayload().to }}</div>
              <div class="text-sm font-semibold text-slate-900 pt-1">
                {{ emailPayload().subject }}
              </div>
            </div>
            <div class="p-4 space-y-3 text-sm text-slate-700">
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <z-badge zType="secondary">Rule: {{ emailPayload().ruleName }}</z-badge>
                <z-badge zType="outline">Region: {{ emailPayload().region }}</z-badge>
              </div>
              <p class="leading-relaxed text-slate-800">{{ emailPayload().summary }}</p>

              @if (emailMetrics().length > 0) {
                <div class="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                    Event Metrics
                  </div>
                  <dl class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    @for (entry of emailMetrics(); track entry.key) {
                      <div>
                        <dt class="text-slate-500">{{ entry.key }}</dt>
                        <dd class="font-mono font-semibold text-slate-900">{{ entry.value }}</dd>
                      </div>
                    }
                  </dl>
                </div>
              }

              @if (emailPayload().url) {
                <div class="pt-1">
                  <a
                    [href]="emailPayload().url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Open Source Event ↗
                  </a>
                </div>
              }
            </div>
          </div>
        }

        @case ('slack_blocks') {
          <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div class="flex items-center justify-between border-b border-slate-200 bg-[#3F0E40] px-4 py-2.5 text-xs text-white">
              <span class="font-semibold">{{ slackPayload().channel }}</span>
              <span class="rounded bg-white/15 px-2 py-0.5 text-[11px]">Slack Block Kit</span>
            </div>
            <div class="p-4 flex gap-3">
              <div class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                WP
              </div>
              <div class="min-w-0 flex-1 space-y-2 border-l-4 border-indigo-500 pl-3">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-slate-900">{{ slackPayload().username }}</span>
                  <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">APP</span>
                </div>

                @for (block of slackBlocks(); track $index) {
                  @if (block.type === 'header' && block.text) {
                    <div class="text-sm font-bold text-slate-900 leading-snug">
                      {{ block.text.text }}
                    </div>
                  }
                  @if (block.type === 'section' && block.text) {
                    <p class="text-sm text-slate-700 leading-relaxed">
                      {{ block.text.text }}
                    </p>
                  }
                  @if (block.type === 'context' && block.elements) {
                    <div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      @for (el of block.elements; track $index) {
                        <span>{{ formatMrkdwn(el.text) }}</span>
                      }
                    </div>
                  }
                  @if (block.type === 'actions' && block.elements) {
                    <div class="pt-1 flex flex-wrap gap-2">
                      @for (el of block.elements; track $index) {
                        @if (el.url) {
                          <a
                            [href]="el.url"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="inline-flex items-center rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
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
          <div class="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-slate-100 shadow-xs">
            <div class="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-xs">
              <span class="font-mono text-emerald-400">{{ rendered()!.previewText }}</span>
              <span class="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">JSON Webhook</span>
            </div>
            <pre class="max-h-72 overflow-auto p-4 text-xs leading-relaxed font-mono text-slate-200">{{ rendered()!.payload | json }}</pre>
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

  protected formatMrkdwn(text: string | { text: string } | undefined): string {
    const raw = typeof text === 'string' ? text : text?.text ?? '';
    return raw.replace(/\*/g, '');
  }

  protected getActionText(text: string | { text: string } | undefined): string {
    return typeof text === 'string' ? text : text?.text ?? 'Open';
  }
}
