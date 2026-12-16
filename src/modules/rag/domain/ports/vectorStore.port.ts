export const VECTOR_STORE = Symbol('VECTOR_STORE');

export interface VectorStorePort {
  isEnabled(): boolean;
  upsert(id: string, content: string, embedding: number[]): Promise<void>;
  search(embedding: number[], k: number): Promise<string[]>;
}
