import { DomainError } from '@/Shared/Domain/Errors/domain.error';

export class RagUnavailableError extends DomainError {
  constructor() {
    super(
      'UNAVAILABLE',
      'RAG vector index is not available (RediSearch module required)',
    );
  }
}
