export const EMBEDDING_PROVIDER = Symbol('EMBEDDING_PROVIDER');

export interface EmbeddingProviderPort {
  embed(text: string): Promise<number[]>;
}
