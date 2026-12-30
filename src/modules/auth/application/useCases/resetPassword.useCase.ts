import { Inject, Injectable } from '@nestjs/common';

import { InvalidResetTokenError } from '@/modules/auth/domain/errors/auth.errors';
import {
  AUTH_CACHE,
  AuthCachePort,
} from '@/modules/auth/domain/ports/authCache.port';
import {
  PASSWORD_HASHER,
  PasswordHasherPort,
} from '@/modules/auth/domain/ports/passwordHasher.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

@Injectable()
export class ResetPasswordUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(AUTH_CACHE)
    private readonly cache: AuthCachePort,
    @Inject(PASSWORD_HASHER)
    private readonly hasher: PasswordHasherPort,
  ) {}

  async execute(token: string, newPassword: string): Promise<{ ok: true }> {
    const key = `reset:${token}`;
    const data = await this.cache.get<{ userId?: string }>(key);
    if (!data?.userId) throw new InvalidResetTokenError();

    const hashedPassword = await this.hasher.hash(newPassword);
    await this.users.updatePassword(data.userId, hashedPassword);
    await this.cache.delete(key);

    return { ok: true };
  }
}
