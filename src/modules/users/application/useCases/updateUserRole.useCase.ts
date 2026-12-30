import { Inject, Injectable } from '@nestjs/common';

import {
  UserAdminValidationError,
  UserNotFoundError,
} from '@/modules/users/domain/errors/users.errors';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';

@Injectable()
export class UpdateUserRoleUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(
    targetUserId: string,
    role: UserRoleEnum,
    actorId: string,
  ): Promise<void> {
    if (targetUserId === actorId && role !== UserRoleEnum.ADMIN) {
      throw new UserAdminValidationError(
        'No puedes quitarte tu propio rol de administrador.',
      );
    }

    const updated = await this.users.updateRole?.(targetUserId, role);
    if (!updated) {
      throw new UserNotFoundError();
    }
  }
}
