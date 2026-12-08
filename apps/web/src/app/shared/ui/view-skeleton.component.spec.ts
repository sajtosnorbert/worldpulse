import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from '@/app.component';
import { routes } from '@/app.routes';
import { AppStateService } from '@/core/services/app-state.service';
import { AuthService } from '@/core/services/auth.service';
import { AdminViewComponent } from '@/features/admin/admin-view.component';
import { ChannelsViewComponent } from '@/features/user/channels-view.component';
import { EventsFeedComponent } from '@/features/user/events-feed.component';
import { InboxViewComponent } from '@/features/user/inbox-view.component';
import { RulesViewComponent } from '@/features/user/rules-view.component';
import { AppViewSkeletonComponent, type SkeletonVariant } from './view-skeleton.component';

@Component({
  standalone: true,
  imports: [AppViewSkeletonComponent],
  template: `<app-view-skeleton [variant]="variant()" />`,
})
class SkeletonHostComponent {
  readonly variant = signal<SkeletonVariant>('rules');
}

function seedState(state: AppStateService): void {
  const now = new Date().toISOString();
  state.channelTypes.set([
    {
      type: 'email',
      displayName: 'Email',
      description: 'Deliver rich HTML alert digests to an email inbox.',
      icon: 'mail',
      supportsLiveMode: true,
      configSchema: [],
      globallyEnabled: true,
      updatedAt: now,
    },
  ]);
  state.channels.set([
    {
      id: 'ch-1',
      userId: 'demo-user',
      channelType: 'email',
      label: 'Primary Ops Email',
      config: { recipientEmail: 'ops@worldpulse.dev', deliveryMode: 'sandbox' },
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ]);
  state.rules.set([
    {
      id: 'r-1',
      userId: 'demo-user',
      name: 'Major Pacific Earthquakes (M5.0+)',
      category: 'natural_disaster',
      minSeverity: 'high',
      keywords: ['pacific'],
      regionFilter: null,
      metricField: 'magnitude',
      metricMinValue: 5.0,
      cooldownMinutes: 15,
      channelIds: ['ch-1'],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ]);
  state.events.set([
    {
      id: 'ev-1',
      externalId: 'usgs-1',
      source: 'usgs',
      category: 'natural_disaster',
      severity: 'critical',
      title: 'M 6.8 - 64 km ESE of Sendai, Japan',
      summary: 'Strong shallow earthquake detected off Honshu coast.',
      region: 'Japan',
      url: 'https://earthquake.usgs.gov',
      occurredAt: now,
      ingestedAt: now,
      metrics: { magnitude: 6.8, depthKm: 18, tsunami: true },
      tags: ['earthquake'],
    },
  ]);
  const delivery = {
    id: 'del-1',
    eventId: 'ev-1',
    ruleId: 'r-1',
    userChannelId: 'ch-1',
    channelType: 'email',
    status: 'sent' as const,
    attemptCount: 1,
    renderedPayload: {
      format: 'email' as const,
      subject: 'Alert',
      previewText: 'M 6.8 Earthquake',
      payload: { html: '<p>Alert</p>' },
    },
    lastError: null,
    suppressionReason: null,
    sentAt: now,
    createdAt: now,
    updatedAt: now,
    eventTitle: 'M 6.8 - 64 km ESE of Sendai, Japan',
    eventSeverity: 'critical' as const,
    ruleName: 'Major Pacific Earthquakes (M5.0+)',
    channelLabel: 'Primary Ops Email',
  };
  state.deliveries.set([delivery]);
  state.adminDeliveries.set([delivery]);
  state.adminOverview.set({
    kpis: {
      totalRules: 1,
      activeRules: 1,
      activeChannels: 1,
      totalEvents: 1,
      deliveriesSent: 1,
      deliveriesFailed: 0,
      deliveriesSuppressed: 0,
      successRate: 100,
    },
    channelSettings: state.channelTypes(),
    recentSourceRuns: [],
    autoPoll: {
      enabled: false,
      intervalSeconds: 120,
      lastRunAt: null,
      sources: [],
    },
  });
}

describe('AppViewSkeletonComponent & Loading Placeholders', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        SkeletonHostComponent,
        AppComponent,
        RulesViewComponent,
        ChannelsViewComponent,
        InboxViewComponent,
        EventsFeedComponent,
        AdminViewComponent,
      ],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  const variants: SkeletonVariant[] = ['rules', 'channels', 'inbox', 'events', 'admin'];

  for (const variant of variants) {
    it(`renders Zard z-skeleton blocks with accessible status role for "${variant}" variant`, () => {
      const fixture = TestBed.createComponent(SkeletonHostComponent);
      fixture.componentInstance.variant.set(variant);
      fixture.detectChanges();

      const host = fixture.nativeElement.querySelector('app-view-skeleton') as HTMLElement;
      expect(host).toBeTruthy();
      expect(host.getAttribute('role')).toBe('status');
      expect(host.getAttribute('aria-label')).toBe('Loading workspace content');

      const skeletons = Array.from(
        fixture.nativeElement.querySelectorAll('z-skeleton') as NodeListOf<HTMLElement>,
      );
      expect(skeletons.length).toBeGreaterThanOrEqual(8);

      for (const el of skeletons) {
        expect(el.getAttribute('aria-hidden')).toBe('true');
        const inner = el.querySelector('[data-slot="skeleton"]') as HTMLElement | null;
        expect(inner).toBeTruthy();
      }
    });
  }

  it('shows z-skeleton placeholders in sidebar counters before initialization and swaps to counts after', () => {
    const auth = TestBed.inject(AuthService);
    auth.persistSession('tok-test', {
      id: 'user-demo-1',
      email: 'alex@worldpulse.dev',
      name: 'Alex Rivera',
      title: 'Risk & Seismic Analyst',
      role: 'user',
      initials: 'AR',
    });
    const state = TestBed.inject(AppStateService);
    const fixture = TestBed.createComponent(AppComponent);
    state.initialized.set(false);
    fixture.detectChanges();

    const aside = fixture.nativeElement.querySelector('aside') as HTMLElement;
    expect(aside.querySelectorAll('z-skeleton').length).toBeGreaterThanOrEqual(5);

    seedState(state);
    state.initialized.set(true);
    fixture.detectChanges();

    expect(aside.querySelectorAll('z-skeleton').length).toBe(0);
    expect(aside.textContent).toContain('1 active');
    auth.clearSession();
  });

  const viewCases: Array<{
    name: string;
    variant: SkeletonVariant;
    component:
      | typeof RulesViewComponent
      | typeof ChannelsViewComponent
      | typeof InboxViewComponent
      | typeof EventsFeedComponent
      | typeof AdminViewComponent;
    expectedHeading: string;
  }> = [
    { name: 'RulesViewComponent', variant: 'rules', component: RulesViewComponent, expectedHeading: 'Alert Rules' },
    { name: 'ChannelsViewComponent', variant: 'channels', component: ChannelsViewComponent, expectedHeading: 'Notification Channels' },
    { name: 'InboxViewComponent', variant: 'inbox', component: InboxViewComponent, expectedHeading: 'Notification Inbox' },
    { name: 'EventsFeedComponent', variant: 'events', component: EventsFeedComponent, expectedHeading: 'World Events' },
    { name: 'AdminViewComponent', variant: 'admin', component: AdminViewComponent, expectedHeading: 'Operations Console' },
  ];

  for (const vc of viewCases) {
    it(`${vc.name} renders <app-view-skeleton variant="${vc.variant}"> before init and avoids empty-state flash`, () => {
      const state = TestBed.inject(AppStateService);
      const fixture = TestBed.createComponent(vc.component as typeof RulesViewComponent);
      state.initialized.set(false);
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('app-view-skeleton')).toBeTruthy();
      expect(el.querySelector('z-empty')).toBeNull();

      seedState(state);
      state.initialized.set(true);
      fixture.detectChanges();

      expect(el.querySelector('app-view-skeleton')).toBeNull();
      expect(el.textContent).toContain(vc.expectedHeading);
    });
  }
});
