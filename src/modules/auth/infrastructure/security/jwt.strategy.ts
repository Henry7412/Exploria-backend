import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { AuthTokenPayload } from '@/modules/auth/domain/ports/tokenService.port';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: AppConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.jwt.secret,
    });
  }

  validate(payload: AuthTokenPayload) {
    return {
      _id: payload.sub,
      username: payload.username ?? null,
      emailOrPhone: payload.emailOrPhone,
      role: payload.role ?? UserRoleEnum.USER,
    };
  }
}
