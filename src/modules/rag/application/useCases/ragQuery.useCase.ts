import { Inject, Injectable } from '@nestjs/common';

import {
  EMBEDDING_PROVIDER,
  EmbeddingProviderPort,
} from '@/modules/rag/domain/ports/embeddingProvider.port';
import {
  VECTOR_STORE,
  VectorStorePort,
} from '@/modules/rag/domain/ports/vectorStore.port';

@Injectable()
export class RagQueryUseCase {
  constructor(
    @Inject(EMBEDDING_PROVIDER)
    private readonly embeddings: EmbeddingProviderPort,
    @Inject(VECTOR_STORE)
    private readonly vectorStore: VectorStorePort,
  ) {}

  async search(query: string, k = 3): Promise<string[]> {
    if (!this.vectorStore.isEnabled()) {
      return [];
    }

    const vector = await this.embeddings.embed(query);
    return this.vectorStore.search(vector, k);
  }
}
