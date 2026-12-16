import { DomainError } from '@/Shared/Domain/Errors/domain.error';

export class PlanNotAvailableError extends DomainError {
  constructor() {
    super('VALIDATION', 'validation.plan_is_not_available');
  }
}
