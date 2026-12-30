import { DomainError } from '@/Shared/Domain/Errors/domain.error';

export class CreditNotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'validation.credit_not_found');
  }
}

export class CreditValidationNotFoundError extends DomainError {
  constructor() {
    super('VALIDATION', 'validation.credit_not_found');
  }
}

export class CreditPackageNotFoundError extends DomainError {
  constructor() {
    super('VALIDATION', 'validation.package_not_found');
  }
}

export class CreditGrantValidationError extends DomainError {
  constructor(message: string) {
    super('VALIDATION', message);
  }
}

export class CreditTargetUserNotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'Usuario no encontrado.');
  }
}
