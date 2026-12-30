export const AUTH_CACHE = Symbol('AUTH_CACHE');

export interface AuthCachePort {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<void>;
}
