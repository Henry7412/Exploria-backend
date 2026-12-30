import { Inject, Injectable } from '@nestjs/common';

import { AuthSessionService } from '@/modules/auth/application/services/authSession.service';
import {
  TOKEN_SERVICE,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';

/** Revoca el refresh token. Es idempotente: nunca falla. */
@Injectable()
export class SignOutUseCase {
  constructor(
    @Inject(TOKEN_SERVICE)
    private readonly tokens: TokenServicePort,
    private readonly sessions: AuthSessionService,
  ) {}

  async execute(refreshToken?: string): Promise<{ ok: true }> {
    if (!refreshToken) return { ok: true };

    try {
      const payload = this.tokens.verifyRefresh(refreshToken);
      await this.sessions.revoke(payload.jti);
    } catch {
      // token vencido o inválido: no hay nada que revocar
    }

    return { ok: true };
  }
}
