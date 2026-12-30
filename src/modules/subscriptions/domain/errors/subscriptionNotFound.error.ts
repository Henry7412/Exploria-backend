import { DomainError } from '@/Shared/Domain/Errors/domain.error';

export class SubscriptionNotFoundError extends DomainError {
  constructor() {
    super('VALIDATION', 'validation.subscription_not_found');
  }
}
