import { Inject, Injectable } from '@nestjs/common';

import { RagUnavailableError } from '@/modules/rag/domain/errors/ragUnavailable.error';
import {
  EMBEDDING_PROVIDER,
  EmbeddingProviderPort,
} from '@/modules/rag/domain/ports/embeddingProvider.port';
import {
  VECTOR_STORE,
  VectorStorePort,
} from '@/modules/rag/domain/ports/vectorStore.port';

@Injectable()
export class RagIngestUseCase {
  constructor(
    @Inject(EMBEDDING_PROVIDER)
    private readonly embeddings: EmbeddingProviderPort,
    @Inject(VECTOR_STORE)
    private readonly vectorStore: VectorStorePort,
  ) {}

  async upsert(id: string, text: string): Promise<void> {
    if (!this.vectorStore.isEnabled()) {
      throw new RagUnavailableError();
    }

    const vector = await this.embeddings.embed(text);
    await this.vectorStore.upsert(id, text, vector);
  }
}
