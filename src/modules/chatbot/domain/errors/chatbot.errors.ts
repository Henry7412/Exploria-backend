import { DomainError } from '@/Shared/Domain/Errors/domain.error';

export class ChatNotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'validation.chat_not_found');
  }
}

export class ChatResultsNotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'validation.not_results_found');
  }
}

export class ChatUserNotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'validation.user_not_found');
  }
}

export class ChatForbiddenError extends DomainError {
  constructor() {
    super('FORBIDDEN', 'validation.you_dont_have_access');
  }
}

export class ChatUnauthenticatedError extends DomainError {
  constructor() {
    super('UNAUTHORIZED', 'validation.user_not_authenticated');
  }
}

export class ChatValidationError extends DomainError {
  constructor(message: string) {
    super('VALIDATION', message);
  }
}
