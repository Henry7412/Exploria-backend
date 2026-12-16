import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import {
  AuthTokenPayload,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';

@Injectable()
export class JwtTokenService implements TokenServicePort {
  constructor(private readonly jwtService: JwtService) {}

  sign(payload: AuthTokenPayload): string {
    return this.jwtService.sign(payload);
  }

  verify(token: string): AuthTokenPayload {
    return this.jwtService.verify<AuthTokenPayload>(token);
  }
}
