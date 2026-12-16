import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

@Injectable()
export class RedisVectorClient implements OnModuleInit {
  private readonly logger = new Logger(RedisVectorClient.name);
  readonly redis: Redis;
  isVectorEnabled = false;

  constructor(config: AppConfigService) {
    const { host, port, password } = config.redis;
    this.redis = new Redis({ host, port, password, lazyConnect: true });
    this.redis.on('error', (err) => {
      this.logger.warn(`RedisVector connection error: ${err.message}`);
    });
  }

  async onModuleInit() {
    await this.createIndex();
  }

  async createIndex() {
    try {
      await this.redis.call(
        'FT.CREATE',
        'idx:rag',
        'ON',
        'HASH',
        'PREFIX',
        '1',
        'rag:',
        'SCHEMA',
        'content',
        'TEXT',
        'embedding',
        'VECTOR',
        'HNSW',
        '6',
        'TYPE',
        'FLOAT32',
        'DIM',
        '1536',
        'DISTANCE_METRIC',
        'COSINE',
      );
      this.isVectorEnabled = true;
    } catch (e: any) {
      const msg = String(e?.message || e);
      if (msg.includes('Index already exists')) {
        this.isVectorEnabled = true;
        this.logger.log('Índice RAG ya existe');
        return;
      }
      this.isVectorEnabled = false;
      this.logger.warn(
        `RediSearch no disponible (${msg}). El RAG vectorial quedará deshabilitado.`,
      );
    }
  }
}
