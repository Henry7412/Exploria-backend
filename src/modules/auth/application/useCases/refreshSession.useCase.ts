import { Inject, Injectable } from '@nestjs/common';

import {
  AuthSessionService,
  AuthSessionView,
} from '@/modules/auth/application/services/authSession.service';
import { InvalidRefreshTokenError } from '@/modules/auth/domain/errors/auth.errors';
import {
  RefreshTokenPayload,
  TOKEN_SERVICE,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

/**
 * Renueva la sesión con rotación: el refresh token usado queda revocado y se
 * emite un par nuevo. Un refresh token ya rotado o revocado es rechazado.
 */
@Injectable()
export class RefreshSessionUseCase {
  constructor(
    @Inject(TOKEN_SERVICE)
    private readonly tokens: TokenServicePort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    private readonly sessions: AuthSessionService,
  ) {}

  async execute(refreshToken?: string): Promise<AuthSessionView> {
    if (!refreshToken) throw new InvalidRefreshTokenError();

    let payload: RefreshTokenPayload;
    try {
      payload = this.tokens.verifyRefresh(refreshToken);
    } catch {
      throw new InvalidRefreshTokenError();
    }

    const active = await this.sessions.isActive(payload.jti, payload.sub);
    if (!active) throw new InvalidRefreshTokenError();

    await this.sessions.revoke(payload.jti);

    const user = await this.users.findActiveById(payload.sub);
    if (!user) throw new InvalidRefreshTokenError();

    const identifier =
      user.username ||
      payload.username ||
      payload.emailOrPhone ||
      user.email ||
      user.phoneNumber ||
      '';
    return this.sessions.issue(user, identifier);
  }
}
