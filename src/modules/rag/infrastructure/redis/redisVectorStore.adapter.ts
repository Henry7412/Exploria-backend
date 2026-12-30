import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

import { VectorStorePort } from '@/modules/rag/domain/ports/vectorStore.port';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

@Injectable()
export class RedisVectorStoreAdapter implements VectorStorePort, OnModuleInit {
  private readonly logger = new Logger(RedisVectorStoreAdapter.name);
  private readonly redis: Redis;
  private vectorEnabled = false;

  constructor(config: AppConfigService) {
    const { host, port, password } = config.redis;
    this.redis = new Redis({ host, port, password, lazyConnect: true });
    this.redis.on('error', (err) => {
      this.logger.warn(`RedisVector connection error: ${err.message}`);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.createIndex();
  }

  isEnabled(): boolean {
    return this.vectorEnabled;
  }

  async upsert(
    id: string,
    content: string,
    embedding: number[],
  ): Promise<void> {
    await this.redis.hset(`rag:${id}`, {
      content,
      embedding: this.toFloat32Buffer(embedding),
    });
  }

  async search(embedding: number[], k: number): Promise<string[]> {
    const knn = `*=>[KNN ${k} @embedding $vec AS score]`;
    const res = (await this.redis.call(
      'FT.SEARCH',
      'idx:rag',
      knn,
      'PARAMS',
      '2',
      'vec',
      this.toFloat32Buffer(embedding),
      'SORTBY',
      'score',
      'ASC',
      'RETURN',
      '1',
      'content',
      'DIALECT',
      '2',
    )) as unknown[];

    if (!Array.isArray(res) || res.length < 2) return [];

    // FT.SEARCH devuelve [total, key1, [field, value], key2, [field, value], ...]
    const contents: string[] = [];
    for (let i = 2; i < res.length; i += 2) {
      const fields = res[i];
      if (Array.isArray(fields) && typeof fields[1] === 'string') {
        contents.push(fields[1]);
      }
    }
    return contents;
  }

  private toFloat32Buffer(vec: number[]): Buffer {
    return Buffer.from(new Float32Array(vec).buffer);
  }

  private async createIndex(): Promise<void> {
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
      this.vectorEnabled = true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('Index already exists')) {
        this.vectorEnabled = true;
        this.logger.log('Índice RAG ya existe');
        return;
      }
      this.vectorEnabled = false;
      this.logger.warn(
        `RediSearch no disponible (${msg}). El RAG vectorial quedará deshabilitado.`,
      );
    }
  }
}
