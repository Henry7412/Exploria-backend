import { Inject, Injectable } from '@nestjs/common';

import {
  UserAdminValidationError,
  UserNotFoundError,
} from '@/modules/users/domain/errors/users.errors';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

@Injectable()
export class UpdateUserStatusUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(
    targetUserId: string,
    active: boolean,
    actorId: string,
  ): Promise<void> {
    if (targetUserId === actorId && !active) {
      throw new UserAdminValidationError(
        'No puedes desactivar tu propia cuenta de administrador.',
      );
    }

    const updated = await this.users.updateActive?.(targetUserId, active);
    if (!updated) {
      throw new UserNotFoundError();
    }
  }
}
