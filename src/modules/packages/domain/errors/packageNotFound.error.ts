import { DomainError } from '@/Shared/Domain/Errors/domain.error';

export class PackageNotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'validation.package_not_found');
  }
}
