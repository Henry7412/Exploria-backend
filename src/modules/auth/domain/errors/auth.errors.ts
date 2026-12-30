import { DomainError } from '@/Shared/Domain/Errors/domain.error';

export class UserAlreadyExistsError extends DomainError {
  constructor() {
    super('VALIDATION', 'validation.user_already_exists');
  }
}

export class UsernameAlreadyExistsError extends DomainError {
  constructor() {
    super('VALIDATION', 'validation.username_unique');
  }
}

export class EmailAlreadyExistsError extends DomainError {
  constructor() {
    super('VALIDATION', 'validation.email_unique');
  }
}

export class AuthUserNotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'validation.user_not_found');
  }
}

export class InvalidCredentialsError extends DomainError {
  constructor() {
    super('VALIDATION', 'auth.failed');
  }
}

export class InvalidResetTokenError extends DomainError {
  constructor() {
    super('VALIDATION', 'validation.token_magic_used');
  }
}

export class UnauthorizedAuthError extends DomainError {
  constructor() {
    super('UNAUTHORIZED', 'validation.unauthorized');
  }
}

export class InvalidRefreshTokenError extends DomainError {
  constructor() {
    super('UNAUTHORIZED', 'validation.unauthorized');
  }
}
