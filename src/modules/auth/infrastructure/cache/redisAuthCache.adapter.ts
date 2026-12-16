import { Injectable } from '@nestjs/common';

import { AuthCachePort } from '@/modules/auth/domain/ports/authCache.port';
import { RedisClientService } from '@/Shared/Infrastructure/Config/Redis/Service/RedisClient.service';

@Injectable()
export class RedisAuthCacheAdapter implements AuthCachePort {
  constructor(private readonly redis: RedisClientService) {}

  async get<T>(key: string): Promise<T | null> {
    const value = await this.redis.getItem(key);
    return (value as T) ?? null;
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    await this.redis.createItem(key, value, ttlSeconds);
  }

  async delete(key: string): Promise<void> {
    await this.redis.deleteItem(key);
  }
}
