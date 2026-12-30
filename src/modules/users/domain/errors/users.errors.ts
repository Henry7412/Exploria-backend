import { DomainError } from '@/Shared/Domain/Errors/domain.error';

export class UserNotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'Usuario no encontrado.');
  }
}

export class UserAdminValidationError extends DomainError {
  constructor(message: string) {
    super('VALIDATION', message);
  }
}
