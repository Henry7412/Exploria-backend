import { Module } from '@nestjs/common';

import { RagIngestUseCase } from '@/modules/rag/application/useCases/ragIngest.useCase';
import { RagQueryUseCase } from '@/modules/rag/application/useCases/ragQuery.useCase';
import { EMBEDDING_PROVIDER } from '@/modules/rag/domain/ports/embeddingProvider.port';
import { VECTOR_STORE } from '@/modules/rag/domain/ports/vectorStore.port';
import { RagIngestController } from '@/modules/rag/infrastructure/http/ragIngest.controller';
import { OpenAiEmbeddingAdapter } from '@/modules/rag/infrastructure/openai/openAiEmbedding.adapter';
import { RedisVectorStoreAdapter } from '@/modules/rag/infrastructure/redis/redisVectorStore.adapter';

@Module({
  controllers: [RagIngestController],
  providers: [
    RagIngestUseCase,
    RagQueryUseCase,
    { provide: EMBEDDING_PROVIDER, useClass: OpenAiEmbeddingAdapter },
    { provide: VECTOR_STORE, useClass: RedisVectorStoreAdapter },
  ],
  exports: [RagIngestUseCase, RagQueryUseCase],
})
export class RagModule {}
