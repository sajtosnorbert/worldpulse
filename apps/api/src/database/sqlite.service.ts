import { Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { DatabaseSync } from 'node:sqlite';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID, scryptSync } from 'node:crypto';
import type { DemoAccountHint } from '@world-alert/shared';

export const DEFAULT_DEMO_USER_ID = 'user-demo-1';
export const MAYA_DEMO_USER_ID = 'user-demo-2';
export const ADMIN_DEMO_USER_ID = 'user-admin-1';
export const SQLITE_DB_PATH = Symbol('SQLITE_DB_PATH');

export const DEMO_ACCOUNTS: readonly DemoAccountHint[] = [
  {
    id: DEFAULT_DEMO_USER_ID,
    email: 'alex@worldpulse.dev',
    password: 'demo1234',
    name: 'Alex Rivera',
    title: 'Risk & Seismic Analyst',
    role: 'user',
    initials: 'AR',
  },
  {
    id: MAYA_DEMO_USER_ID,
    email: 'maya@worldpulse.dev',
    password: 'demo1234',
    name: 'Maya Chen',
    title: 'Markets & Macro Desk',
    role: 'user',
    initials: 'MC',
  },
  {
    id: ADMIN_DEMO_USER_ID,
    email: 'admin@worldpulse.dev',
    password: 'admin1234',
    name: 'Ops Admin',
    title: 'Platform Operations',
    role: 'admin',
    initials: 'OP',
  },
] as const;

export function hashDemoPassword(password: string, salt: string): string {
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
}

@Injectable()
export class SqliteService implements OnModuleInit, OnModuleDestroy {
  private db!: DatabaseSync;
  private readonly dbPath: string;

  constructor(@Optional() @Inject(SQLITE_DB_PATH) customDbPath?: string) {
    this.dbPath =
      customDbPath ??
      process.env.SQLITE_DB_PATH ??
      path.resolve(process.cwd(), 'data', 'world-alerts.sqlite');
  }

  onModuleInit(): void {
    this.init();
  }

  init(): void {
    if (this.db) return;

    if (this.dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.createSchema();
    this.seedDefaultsIfEmpty();
  }

  onModuleDestroy(): void {
    if (this.db) {
      this.db.close();
    }
  }

  get connection(): DatabaseSync {
    if (!this.db) {
      this.init();
    }
    return this.db;
  }

  private createSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        title TEXT NOT NULL,
        role TEXT NOT NULL,
        initials TEXT NOT NULL,
        theme TEXT NOT NULL DEFAULT 'dark',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS world_events (
        id TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        external_id TEXT NOT NULL,
        category TEXT NOT NULL,
        severity TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        region TEXT NOT NULL,
        url TEXT,
        metrics_json TEXT NOT NULL DEFAULT '{}',
        tags_json TEXT NOT NULL DEFAULT '[]',
        occurred_at TEXT NOT NULL,
        ingested_at TEXT NOT NULL,
        UNIQUE(source, external_id)
      );

      CREATE TABLE IF NOT EXISTS user_channels (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        channel_type TEXT NOT NULL,
        label TEXT NOT NULL,
        config_json TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS alert_rules (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        min_severity TEXT NOT NULL,
        keywords_json TEXT NOT NULL DEFAULT '[]',
        region_filter TEXT,
        metric_field TEXT,
        metric_min_value REAL,
        cooldown_minutes INTEGER NOT NULL DEFAULT 15,
        channel_ids_json TEXT NOT NULL DEFAULT '[]',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS deliveries (
        id TEXT PRIMARY KEY,
        rule_id TEXT NOT NULL,
        event_id TEXT NOT NULL,
        user_channel_id TEXT NOT NULL,
        channel_type TEXT NOT NULL,
        status TEXT NOT NULL,
        attempt_count INTEGER NOT NULL DEFAULT 1,
        last_error TEXT,
        suppression_reason TEXT,
        rendered_payload_json TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sent_at TEXT,
        read_at TEXT,
        UNIQUE(rule_id, event_id, user_channel_id),
        FOREIGN KEY(rule_id) REFERENCES alert_rules(id) ON DELETE CASCADE,
        FOREIGN KEY(event_id) REFERENCES world_events(id) ON DELETE CASCADE,
        FOREIGN KEY(user_channel_id) REFERENCES user_channels(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS channel_settings (
        channel_type TEXT PRIMARY KEY,
        globally_enabled INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS source_runs (
        id TEXT PRIMARY KEY,
        source_name TEXT NOT NULL,
        status TEXT NOT NULL,
        fetched_count INTEGER NOT NULL DEFAULT 0,
        inserted_count INTEGER NOT NULL DEFAULT 0,
        matched_deliveries INTEGER NOT NULL DEFAULT 0,
        error_message TEXT,
        started_at TEXT NOT NULL,
        finished_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_events_occurred_at ON world_events(occurred_at DESC);
      CREATE INDEX IF NOT EXISTS idx_deliveries_created_at ON deliveries(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_deliveries_rule_channel_sent ON deliveries(rule_id, user_channel_id, status, sent_at DESC);
    `);

    // Safe additive migrations for existing SQLite files created before v2 columns
    this.ensureColumn('users', 'theme', "TEXT NOT NULL DEFAULT 'dark'");
    this.ensureColumn('alert_rules', 'region_filter', 'TEXT');
    this.ensureColumn('deliveries', 'read_at', 'TEXT');
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
    }
  }

  private seedDefaultsIfEmpty(): void {
    const now = new Date().toISOString();

    // Ensure demo users exist (even on in-memory test databases)
    const upsertUser = this.db.prepare(`
      INSERT OR IGNORE INTO users (id, email, password_hash, name, title, role, initials, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const acc of DEMO_ACCOUNTS) {
      upsertUser.run(
        acc.id,
        acc.email,
        hashDemoPassword(acc.password, acc.id),
        acc.name,
        acc.title,
        acc.role,
        acc.initials,
        now,
      );
    }

    // Ensure global kill-switch rows exist for built-in channel types
    const upsertSetting = this.db.prepare(`
      INSERT OR IGNORE INTO channel_settings (channel_type, globally_enabled, updated_at)
      VALUES (?, 1, ?)
    `);
    for (const type of ['email', 'slack', 'webhook']) {
      upsertSetting.run(type, now);
    }

    // Skip demo data seeding for in-memory test databases unless explicitly seeded by tests
    if (this.dbPath === ':memory:') {
      return;
    }

    const existingChannels = this.db
      .prepare('SELECT COUNT(*) as count FROM user_channels WHERE user_id = ?')
      .get(DEFAULT_DEMO_USER_ID) as { count: number };

    if (existingChannels.count === 0) {
      this.seedAlexWorkspace(now);
    }

    const existingMayaChannels = this.db
      .prepare('SELECT COUNT(*) as count FROM user_channels WHERE user_id = ?')
      .get(MAYA_DEMO_USER_ID) as { count: number };

    if (existingMayaChannels.count === 0) {
      this.seedMayaWorkspace(now);
    }
  }

  private seedAlexWorkspace(now: string): void {

    const emailChannelId = 'ch-email-primary';
    const slackChannelId = 'ch-slack-ops';
    const webhookChannelId = 'ch-webhook-pager';

    const insertChannel = this.db.prepare(`
      INSERT INTO user_channels (id, user_id, channel_type, label, config_json, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    `);

    insertChannel.run(
      emailChannelId,
      DEFAULT_DEMO_USER_ID,
      'email',
      'Alex Rivera — Work Email',
      JSON.stringify({
        recipientEmail: 'alex.rivera@acme-intel.io',
        deliveryMode: 'sandbox',
        includeRawMetrics: true,
        simulateFailure: false,
      }),
      now,
      now,
    );

    insertChannel.run(
      slackChannelId,
      DEFAULT_DEMO_USER_ID,
      'slack',
      '#world-alerts Slack Channel',
      JSON.stringify({
        channelName: '#world-alerts',
        webhookUrl: 'https://hooks.slack.com/services/T00000000/B00000000/DEMO_SANDBOX_TOKEN',
        deliveryMode: 'sandbox',
        mentionChannel: false,
        simulateFailure: false,
      }),
      now,
      now,
    );

    insertChannel.run(
      webhookChannelId,
      DEFAULT_DEMO_USER_ID,
      'webhook',
      'Incident Automation Webhook',
      JSON.stringify({
        endpointUrl: 'https://hooks.example.com/world-alerts/ingest',
        deliveryMode: 'sandbox',
        signingSecret: 'whsec_demo_preview_key',
        simulateFailure: false,
      }),
      now,
      now,
    );

    const insertRule = this.db.prepare(`
      INSERT INTO alert_rules (
        id, user_id, name, category, min_severity, keywords_json,
        metric_field, metric_min_value, cooldown_minutes, channel_ids_json,
        is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const ruleQuakeId = 'rule-major-quakes';
    const ruleMarketId = 'rule-market-swings';
    const ruleNewsId = 'rule-breaking-energy';

    insertRule.run(
      ruleQuakeId,
      DEFAULT_DEMO_USER_ID,
      'Major Pacific & Global Earthquakes (M5.0+)',
      'natural_disaster',
      'medium',
      JSON.stringify([]),
      'magnitude',
      5.0,
      30,
      JSON.stringify([emailChannelId, slackChannelId]),
      1,
      now,
      now,
    );

    insertRule.run(
      ruleMarketId,
      DEFAULT_DEMO_USER_ID,
      'High-Volatility Market Swings (±4%+)',
      'market_movement',
      'high',
      JSON.stringify(['S&P', 'NVDA', 'BTC', 'Fed', 'rate']),
      'percentChange',
      4.0,
      15,
      JSON.stringify([slackChannelId, webhookChannelId]),
      1,
      now,
      now,
    );

    insertRule.run(
      ruleNewsId,
      DEFAULT_DEMO_USER_ID,
      'Critical Global Breaking News',
      'breaking_news',
      'high',
      JSON.stringify(['supply chain', 'outage', 'sanctions', 'emergency']),
      null,
      null,
      20,
      JSON.stringify([emailChannelId]),
      1,
      now,
      now,
    );

    // Seed 4 realistic baseline events so Rule Builder dry-run & Inbox feel alive immediately
    const insertEvent = this.db.prepare(`
      INSERT INTO world_events (
        id, source, external_id, category, severity, title, summary, region,
        url, metrics_json, tags_json, occurred_at, ingested_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

    const ev1 = 'evt-seed-quake-1';
    const ev2 = 'evt-seed-market-1';
    const ev3 = 'evt-seed-news-1';
    const ev4 = 'evt-seed-quake-2';

    insertEvent.run(
      ev1,
      'usgs_earthquake',
      'seed-us6000ugxt',
      'natural_disaster',
      'medium',
      'M 5.4 - 120 km SSW of Kokopo, Papua New Guinea',
      'USGS reviewed seismic event at 57.4 km depth. No tsunami warning issued.',
      'Papua New Guinea',
      'https://earthquake.usgs.gov/earthquakes/eventpage/us6000ugxt',
      JSON.stringify({ magnitude: 5.4, depthKm: 57.4, tsunami: false, latitude: -5.2975, longitude: 151.7435 }),
      JSON.stringify(['earthquake', 'seismic', 'usgs', 'pacific']),
      minsAgo(95),
      minsAgo(94),
    );

    insertEvent.run(
      ev2,
      'simulator',
      'seed-mkt-nvda-drop',
      'market_movement',
      'high',
      'NVDA drops -6.2% following semiconductor export restriction headlines',
      'Rapid intraday sell-off triggered volatility alerts across US tech benchmarks and S&P futures.',
      'United States / Global Markets',
      'https://finance.example.com/alerts/nvda-volatility',
      JSON.stringify({ ticker: 'NVDA', percentChange: -6.2, price: 128.4 }),
      JSON.stringify(['market', 'equities', 'NVDA', 'S&P', 'semiconductors']),
      minsAgo(52),
      minsAgo(51),
    );

    insertEvent.run(
      ev3,
      'simulator',
      'seed-news-cable-outage',
      'breaking_news',
      'critical',
      'Major subsea fiber outage disrupts Europe–Asia cloud and supply chain routing',
      'Multiple tier-1 carriers report latency spikes and packet loss across Red Sea subsea corridors.',
      'EMEA / APAC',
      'https://news.example.com/breaking/subsea-cable-outage',
      JSON.stringify({}),
      JSON.stringify(['breaking', 'outage', 'infrastructure', 'supply chain']),
      minsAgo(28),
      minsAgo(27),
    );

    insertEvent.run(
      ev4,
      'usgs_earthquake',
      'seed-us6000ugxw',
      'natural_disaster',
      'low',
      'M 4.6 - 87 km SSE of Hihifo, Tonga',
      'Moderate shallow tremor detected by USGS global seismic network (10 km depth).',
      'Tonga',
      'https://earthquake.usgs.gov/earthquakes/eventpage/us6000ugxw',
      JSON.stringify({ magnitude: 4.6, depthKm: 10.0, tsunami: false, latitude: -16.6883, longitude: -173.5004 }),
      JSON.stringify(['earthquake', 'seismic', 'usgs']),
      minsAgo(14),
      minsAgo(13),
    );

    // Seed sample deliveries (including 1 failed delivery so Admin Retry is immediately demonstrable!)
    const insertDelivery = this.db.prepare(`
      INSERT INTO deliveries (
        id, rule_id, event_id, user_channel_id, channel_type, status,
        attempt_count, last_error, suppression_reason, rendered_payload_json,
        created_at, updated_at, sent_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertDelivery.run(
      randomUUID(),
      ruleQuakeId,
      ev1,
      emailChannelId,
      'email',
      'sent',
      1,
      null,
      null,
      JSON.stringify({
        format: 'email',
        subject: '[MEDIUM] M 5.4 - 120 km SSW of Kokopo, Papua New Guinea',
        previewText: 'Alert matched "Major Pacific & Global Earthquakes (M5.0+)"',
        payload: {
          to: 'alex.rivera@acme-intel.io',
          from: 'alerts@worldpulse.local',
          subject: '[MEDIUM] M 5.4 - 120 km SSW of Kokopo, Papua New Guinea',
          severity: 'medium',
          category: 'natural_disaster',
          ruleName: 'Major Pacific & Global Earthquakes (M5.0+)',
          summary: 'USGS reviewed seismic event at 57.4 km depth. No tsunami warning issued.',
          region: 'Papua New Guinea',
          metrics: { magnitude: 5.4, depthKm: 57.4, tsunami: false },
          url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us6000ugxt',
        },
      }),
      minsAgo(94),
      minsAgo(94),
      minsAgo(94),
    );

    insertDelivery.run(
      randomUUID(),
      ruleMarketId,
      ev2,
      slackChannelId,
      'slack',
      'sent',
      1,
      null,
      null,
      JSON.stringify({
        format: 'slack_blocks',
        previewText: 'HIGH: NVDA drops -6.2% following semiconductor export restriction headlines',
        payload: {
          channel: '#world-alerts',
          username: 'WorldPulse Alerts',
          blocks: [
            {
              type: 'header',
              text: { type: 'plain_text', text: 'HIGH | NVDA drops -6.2% following semiconductor export restriction headlines' },
            },
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: 'Rapid intraday sell-off triggered volatility alerts across US tech benchmarks and S&P futures.',
              },
            },
            {
              type: 'context',
              elements: [
                { type: 'mrkdwn', text: '*Rule:* High-Volatility Market Swings (±4%+)' },
                { type: 'mrkdwn', text: '*Region:* United States / Global Markets' },
                { type: 'mrkdwn', text: '*Metric:* NVDA -6.2%' },
              ],
            },
          ],
        },
      }),
      minsAgo(51),
      minsAgo(51),
      minsAgo(51),
    );

    insertDelivery.run(
      randomUUID(),
      ruleMarketId,
      ev2,
      webhookChannelId,
      'webhook',
      'failed',
      1,
      'Simulated downstream timeout: 504 Gateway Timeout from hooks.example.com',
      null,
      JSON.stringify({
        format: 'webhook_json',
        previewText: 'POST https://hooks.example.com/world-alerts/ingest',
        payload: {
          event: { id: ev2, category: 'market_movement', severity: 'high', title: 'NVDA drops -6.2%' },
          rule: { id: ruleMarketId, name: 'High-Volatility Market Swings (±4%+)' },
        },
      }),
      minsAgo(51),
      minsAgo(51),
      null,
    );

    insertDelivery.run(
      randomUUID(),
      ruleNewsId,
      ev3,
      emailChannelId,
      'email',
      'sent',
      1,
      null,
      null,
      JSON.stringify({
        format: 'email',
        subject: '[CRITICAL] Major subsea fiber outage disrupts Europe–Asia cloud and supply chain routing',
        previewText: 'Alert matched "Critical Global Breaking News"',
        payload: {
          to: 'alex.rivera@acme-intel.io',
          from: 'alerts@worldpulse.local',
          subject: '[CRITICAL] Major subsea fiber outage disrupts Europe–Asia cloud and supply chain routing',
          severity: 'critical',
          category: 'breaking_news',
          ruleName: 'Critical Global Breaking News',
          summary: 'Multiple tier-1 carriers report latency spikes and packet loss across Red Sea subsea corridors.',
          region: 'EMEA / APAC',
          metrics: {},
          url: 'https://news.example.com/breaking/subsea-cable-outage',
        },
      }),
      minsAgo(27),
      minsAgo(27),
      minsAgo(27),
    );
  }

  private seedMayaWorkspace(now: string): void {
    const mayaEmailId = 'ch-maya-email';
    const mayaSlackId = 'ch-maya-slack';

    const insertChannel = this.db.prepare(`
      INSERT OR IGNORE INTO user_channels (id, user_id, channel_type, label, config_json, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    `);

    insertChannel.run(
      mayaEmailId,
      MAYA_DEMO_USER_ID,
      'email',
      'Maya Chen — Markets Desk Email',
      JSON.stringify({
        recipientEmail: 'maya.chen@markets-desk.io',
        deliveryMode: 'sandbox',
        includeRawMetrics: true,
        simulateFailure: false,
      }),
      now,
      now,
    );

    insertChannel.run(
      mayaSlackId,
      MAYA_DEMO_USER_ID,
      'slack',
      '#markets-desk Slack Alerts',
      JSON.stringify({
        channelName: '#markets-desk',
        webhookUrl: 'https://hooks.slack.com/services/T00000000/B00000001/MAYA_SANDBOX_TOKEN',
        deliveryMode: 'sandbox',
        mentionChannel: true,
        simulateFailure: false,
      }),
      now,
      now,
    );

    const insertRule = this.db.prepare(`
      INSERT OR IGNORE INTO alert_rules (
        id, user_id, name, category, min_severity, keywords_json, region_filter,
        metric_field, metric_min_value, cooldown_minutes, channel_ids_json,
        is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const mayaCryptoRuleId = 'rule-maya-crypto-fx';
    const mayaMacroRuleId = 'rule-maya-macro-news';

    insertRule.run(
      mayaCryptoRuleId,
      MAYA_DEMO_USER_ID,
      'Crypto & Equities Volatility (±3%+)',
      'market_movement',
      'medium',
      JSON.stringify(['BTC', 'ETH', 'SOL', 'NVDA', 'S&P']),
      null,
      'percentChange',
      3.0,
      10,
      JSON.stringify([mayaSlackId, mayaEmailId]),
      1,
      now,
      now,
    );

    insertRule.run(
      mayaMacroRuleId,
      MAYA_DEMO_USER_ID,
      'EMEA & Global Macro Breaking News',
      'breaking_news',
      'high',
      JSON.stringify(['rate', 'sanctions', 'outage', 'central bank', 'tariff']),
      'EMEA',
      null,
      null,
      20,
      JSON.stringify([mayaEmailId]),
      1,
      now,
      now,
    );

    const existingEvent = this.db
      .prepare('SELECT id FROM world_events WHERE id = ?')
      .get('evt-seed-market-1') as { id: string } | undefined;

    if (existingEvent) {
      const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
      this.db
        .prepare(
          `INSERT OR IGNORE INTO deliveries (
            id, rule_id, event_id, user_channel_id, channel_type, status,
            attempt_count, last_error, suppression_reason, rendered_payload_json,
            created_at, updated_at, sent_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          'del-maya-seed-1',
          mayaCryptoRuleId,
          existingEvent.id,
          mayaSlackId,
          'slack',
          'sent',
          1,
          null,
          null,
          JSON.stringify({
            format: 'slack_blocks',
            previewText: 'HIGH: NVDA drops -6.2% following semiconductor export restriction headlines',
            payload: {
              channel: '#markets-desk',
              username: 'WorldPulse Alerts',
              blocks: [
                {
                  type: 'header',
                  text: {
                    type: 'plain_text',
                    text: 'HIGH | NVDA drops -6.2% following semiconductor export restriction headlines',
                  },
                },
                {
                  type: 'context',
                  elements: [
                    { type: 'mrkdwn', text: '*Rule:* Crypto & Equities Volatility (±3%+)' },
                    { type: 'mrkdwn', text: '*Metric:* NVDA -6.2%' },
                  ],
                },
              ],
            },
          }),
          minsAgo(45),
          minsAgo(45),
          minsAgo(45),
        );
    }
  }
}
