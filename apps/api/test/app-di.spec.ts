import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { ChannelRegistryService } from '../src/channels/channel-registry.service';

describe('AppModule NestJS DI Bootstrap', () => {
  it('resolves all NestJS providers and controllers without UnknownDependenciesException', async () => {
    const prevDbPath = process.env.SQLITE_DB_PATH;
    process.env.SQLITE_DB_PATH = ':memory:';
    try {
      const ctx = await NestFactory.createApplicationContext(AppModule, { logger: false });
      const registry = ctx.get(ChannelRegistryService);
      expect(registry.listChannelTypes().map((c) => c.type).sort()).toEqual([
        'email',
        'slack',
        'webhook',
      ]);
      await ctx.close();
    } finally {
      if (prevDbPath === undefined) {
        delete process.env.SQLITE_DB_PATH;
      } else {
        process.env.SQLITE_DB_PATH = prevDbPath;
      }
    }
  });
});
