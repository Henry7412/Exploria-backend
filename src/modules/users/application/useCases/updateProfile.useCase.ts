import { Inject, Injectable } from '@nestjs/common';

import { UpdateUserProfileInput } from '@/modules/users/domain/entities/user.entity';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

@Injectable()
export class UpdateProfileUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(userId: string, input: UpdateUserProfileInput): Promise<void> {
    await this.users.updateProfile(userId, input);
  }
}
