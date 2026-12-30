import { BullModule } from '@nestjs/bull';
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { CacheModuleAsyncOptions } from '@nestjs/common/cache';
import { redisStore } from 'cache-manager-redis-store';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';
import { RedisClientService } from './Service/RedisClient.service';

export const RedisOptions: CacheModuleAsyncOptions = {
  isGlobal: true,
  useFactory: async (config: AppConfigService) => {
    const { host, port, password } = config.redis;

    return {
      store: await redisStore({
        socket: {
          host,
          port,
        },
        password,
        database: 1,
      }),
    };
  },

  inject: [AppConfigService],
};

@Module({
  imports: [
    CacheModule.registerAsync(RedisOptions),
    BullModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        redis: config.redis,
      }),
    }),
  ],
  controllers: [],
  providers: [RedisClientService],
  exports: [RedisClientService],
})
export class RedisConfigMain {}
