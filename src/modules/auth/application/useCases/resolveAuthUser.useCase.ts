import { Inject, Injectable } from '@nestjs/common';

import { UnauthorizedAuthError } from '@/modules/auth/domain/errors/auth.errors';
import {
  AUTH_CACHE,
  AuthCachePort,
} from '@/modules/auth/domain/ports/authCache.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

export interface CachedAuthUser {
  _id: string;
  username: string | null;
  names: string;
  lastNames: string;
  email: string | null;
  phoneNumber: string | null;
  picture: string | null;
  picturePath: string | null;
  role: UserRoleEnum;
}

@Injectable()
export class ResolveAuthUserUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(AUTH_CACHE)
    private readonly cache: AuthCachePort,
    private readonly config: AppConfigService,
  ) {}

  async execute(userId: string): Promise<CachedAuthUser> {
    if (!userId) throw new UnauthorizedAuthError();

    const cached = await this.cache.get<CachedAuthUser>(userId);
    if (cached) return cached;

    const user = await this.users.findActiveById(userId);
    if (!user) throw new UnauthorizedAuthError();

    const publicBase = this.config.awsS3.publicUrl;
    const payload: CachedAuthUser = {
      _id: user.id,
      username: user.username,
      names: user.names,
      lastNames: user.lastNames,
      email: user.email,
      phoneNumber: user.phoneNumber,
      picture:
        user.picture && publicBase ? `${publicBase}/${user.picture}` : null,
      picturePath: user.picture,
      role: user.role,
    };

    await this.cache.set(user.id, payload);
    return payload;
  }
}
