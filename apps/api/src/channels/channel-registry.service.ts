import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ChannelTypeWithStatus } from '../common/types/domain.types';
import { SqliteService } from '../database/sqlite.service';
import { CHANNEL_ADAPTERS, NotificationChannelAdapter } from './channel-adapter.interface';

@Injectable()
export class ChannelRegistryService {
  private readonly adapterMap = new Map<string, NotificationChannelAdapter>();

  constructor(
    @Inject(CHANNEL_ADAPTERS) adapters: NotificationChannelAdapter[],
    private readonly sqlite: SqliteService,
  ) {
    for (const adapter of adapters) {
      this.adapterMap.set(adapter.descriptor.type, adapter);
    }
  }

  getAdapter(channelType: string): NotificationChannelAdapter {
    const adapter = this.adapterMap.get(channelType);
    if (!adapter) {
      throw new NotFoundException(`Unsupported channel type: "${channelType}"`);
    }
    return adapter;
  }

  hasAdapter(channelType: string): boolean {
    return this.adapterMap.has(channelType);
  }

  listChannelTypes(): ChannelTypeWithStatus[] {
    const rows = this.sqlite.connection
      .prepare('SELECT channel_type, globally_enabled, updated_at FROM channel_settings')
      .all() as Array<{ channel_type: string; globally_enabled: number; updated_at: string }>;

    const statusMap = new Map(rows.map((r) => [r.channel_type, r]));

    return Array.from(this.adapterMap.values()).map((adapter) => {
      const setting = statusMap.get(adapter.descriptor.type);
      return {
        ...adapter.descriptor,
        globallyEnabled: setting ? setting.globally_enabled === 1 : true,
        updatedAt: setting?.updated_at ?? new Date().toISOString(),
      };
    });
  }

  isGloballyEnabled(channelType: string): boolean {
    const row = this.sqlite.connection
      .prepare('SELECT globally_enabled FROM channel_settings WHERE channel_type = ?')
      .get(channelType) as { globally_enabled: number } | undefined;

    return row ? row.globally_enabled === 1 : true;
  }

  setGloballyEnabled(channelType: string, enabled: boolean): ChannelTypeWithStatus {
    const adapter = this.getAdapter(channelType);
    const now = new Date().toISOString();
    this.sqlite.connection
      .prepare(
        `INSERT INTO channel_settings (channel_type, globally_enabled, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(channel_type) DO UPDATE SET globally_enabled = excluded.globally_enabled, updated_at = excluded.updated_at`,
      )
      .run(channelType, enabled ? 1 : 0, now);

    return {
      ...adapter.descriptor,
      globallyEnabled: enabled,
      updatedAt: now,
    };
  }
}
