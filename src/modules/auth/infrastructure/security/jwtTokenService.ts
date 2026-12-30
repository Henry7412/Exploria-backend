import { Injectable } from '@nestjs/common';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';

import {
  AuthTokenPayload,
  RefreshTokenPayload,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

type TokenType = 'access' | 'refresh';
type SignedClaims<T> = T & { type?: TokenType };

@Injectable()
export class JwtTokenService implements TokenServicePort {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: AppConfigService,
  ) {}

  sign(payload: AuthTokenPayload): string {
    return this.jwtService.sign(
      { ...payload, type: 'access' },
      {
        secret: this.config.jwt.secret,
        expiresIn: this.config.jwt.expiresIn as JwtSignOptions['expiresIn'],
      },
    );
  }

  verify(token: string): AuthTokenPayload {
    const claims = this.jwtService.verify<SignedClaims<AuthTokenPayload>>(
      token,
      { secret: this.config.jwt.secret },
    );
    if (claims.type === 'refresh') {
      throw new Error('Refresh token cannot be used as access token');
    }
    return {
      sub: claims.sub,
      username: claims.username ?? null,
      emailOrPhone: claims.emailOrPhone,
      role: claims.role,
    };
  }

  signRefresh(payload: RefreshTokenPayload): string {
    return this.jwtService.sign(
      { ...payload, type: 'refresh' },
      {
        secret: this.config.jwt.refreshSecret,
        expiresIn: this.config.jwt
          .refreshExpiresIn as JwtSignOptions['expiresIn'],
      },
    );
  }

  verifyRefresh(token: string): RefreshTokenPayload {
    const claims = this.jwtService.verify<SignedClaims<RefreshTokenPayload>>(
      token,
      { secret: this.config.jwt.refreshSecret },
    );
    if (claims.type !== 'refresh' || !claims.jti || !claims.sub) {
      throw new Error('Invalid refresh token');
    }
    return {
      sub: claims.sub,
      jti: claims.jti,
      username: claims.username ?? null,
      emailOrPhone: claims.emailOrPhone,
      role: claims.role,
    };
  }
}
