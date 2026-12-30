import { randomUUID } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';

import {
  AUTH_CACHE,
  AuthCachePort,
} from '@/modules/auth/domain/ports/authCache.port';
import {
  TOKEN_SERVICE,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';
import { UserEntity } from '@/modules/users/domain/entities/user.entity';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

export const REFRESH_KEY_PREFIX = 'auth:refresh:';

export interface StoredRefreshSession {
  userId: string;
}

export interface AuthSessionView {
  accessToken: string;
  refreshToken: string;
  user: {
    username: string | null;
    names: string;
    lastNames: string;
    email: string | null;
    phoneNumber: string | null;
    picture: string | null;
    role: UserRoleEnum;
  };
}

/**
 * Emite el par access/refresh token y registra el refresh token en caché
 * para poder rotarlo y revocarlo.
 */
@Injectable()
export class AuthSessionService {
  constructor(
    @Inject(TOKEN_SERVICE)
    private readonly tokens: TokenServicePort,
    @Inject(AUTH_CACHE)
    private readonly cache: AuthCachePort,
    private readonly config: AppConfigService,
  ) {}

  async issue(user: UserEntity, identifier?: string): Promise<AuthSessionView> {
    const jti = randomUUID();
    const emailOrPhone =
      identifier || user.username || user.email || user.phoneNumber || '';
    const payload = {
      sub: user.id,
      username: user.username,
      emailOrPhone,
      role: user.role,
    };

    const accessToken = this.tokens.sign(payload);
    const refreshToken = this.tokens.signRefresh({ ...payload, jti });

    await this.cache.set(
      `${REFRESH_KEY_PREFIX}${jti}`,
      { userId: user.id } satisfies StoredRefreshSession,
      this.config.jwt.refreshTtlSeconds,
    );

    const publicBase = this.config.awsS3.publicUrl;
    return {
      accessToken,
      refreshToken,
      user: {
        username: user.username,
        names: user.names,
        lastNames: user.lastNames,
        email: user.email,
        phoneNumber: user.phoneNumber,
        picture:
          user.picture && publicBase ? `${publicBase}/${user.picture}` : null,
        role: user.role,
      },
    };
  }

  async revoke(jti: string): Promise<void> {
    await this.cache.delete(`${REFRESH_KEY_PREFIX}${jti}`);
  }

  async isActive(jti: string, userId: string): Promise<boolean> {
    const stored = await this.cache.get<StoredRefreshSession>(
      `${REFRESH_KEY_PREFIX}${jti}`,
    );
    return Boolean(stored && stored.userId === userId);
  }
}
