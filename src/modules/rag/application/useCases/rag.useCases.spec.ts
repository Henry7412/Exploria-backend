import { RagIngestUseCase } from '@/modules/rag/application/useCases/ragIngest.useCase';
import { RagQueryUseCase } from '@/modules/rag/application/useCases/ragQuery.useCase';
import { RagUnavailableError } from '@/modules/rag/domain/errors/ragUnavailable.error';
import { EmbeddingProviderPort } from '@/modules/rag/domain/ports/embeddingProvider.port';
import { VectorStorePort } from '@/modules/rag/domain/ports/vectorStore.port';

class FakeEmbeddings implements EmbeddingProviderPort {
  embed(text: string): Promise<number[]> {
    return Promise.resolve([text.length, 1]);
  }
}

class InMemoryVectorStore implements VectorStorePort {
  enabled = true;
  readonly docs = new Map<string, { content: string; embedding: number[] }>();

  isEnabled(): boolean {
    return this.enabled;
  }

  upsert(id: string, content: string, embedding: number[]): Promise<void> {
    this.docs.set(id, { content, embedding });
    return Promise.resolve();
  }

  search(_embedding: number[], k: number): Promise<string[]> {
    void _embedding;
    return Promise.resolve(
      [...this.docs.values()].slice(0, k).map((d) => d.content),
    );
  }
}

describe('rag use cases', () => {
  it('ingesta y busca documentos cuando el índice vectorial está disponible', async () => {
    const store = new InMemoryVectorStore();
    const embeddings = new FakeEmbeddings();

    await new RagIngestUseCase(embeddings, store).upsert('doc1', 'Cusco Perú');
    const results = await new RagQueryUseCase(embeddings, store).search(
      'Cusco',
      2,
    );

    expect(results).toEqual(['Cusco Perú']);
  });

  it('devuelve lista vacía al buscar y falla con RagUnavailableError al ingestar si RediSearch no está activo', async () => {
    const store = new InMemoryVectorStore();
    store.enabled = false;
    const embeddings = new FakeEmbeddings();

    expect(
      await new RagQueryUseCase(embeddings, store).search('Cusco'),
    ).toEqual([]);
    await expect(
      new RagIngestUseCase(embeddings, store).upsert('doc1', 'texto'),
    ).rejects.toBeInstanceOf(RagUnavailableError);
  });

  it('devuelve lista vacía sin romper el chat si falla el proveedor de embeddings', async () => {
    const store = new InMemoryVectorStore();
    const failingEmbeddings: EmbeddingProviderPort = {
      embed: () => Promise.reject(new Error('provider unavailable')),
    };

    const results = await new RagQueryUseCase(failingEmbeddings, store).search(
      'Lima',
    );
    expect(results).toEqual([]);
  });
});
