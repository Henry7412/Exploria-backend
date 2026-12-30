import { Inject, Injectable, Logger } from '@nestjs/common';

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
  private readonly logger = new Logger(RagQueryUseCase.name);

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

    try {
      const vector = await this.embeddings.embed(query);
      return await this.vectorStore.search(vector, k);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Error al consultar RAG (se continúa sin contexto): ${msg}`,
      );
      return [];
    }
  }
}
