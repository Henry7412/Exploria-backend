import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';

export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');

export interface AuthTokenPayload {
  sub: string;
  username?: string | null;
  emailOrPhone?: string;
  role?: UserRoleEnum;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  username?: string | null;
  emailOrPhone?: string;
  role?: UserRoleEnum;
}

export interface TokenServicePort {
  /** Firma un access token de corta duración. */
  sign(payload: AuthTokenPayload): string;
  /** Verifica un access token (rechaza refresh tokens). */
  verify(token: string): AuthTokenPayload;
  /** Firma un refresh token de larga duración identificado por `jti`. */
  signRefresh(payload: RefreshTokenPayload): string;
  /** Verifica un refresh token (rechaza access tokens). */
  verifyRefresh(token: string): RefreshTokenPayload;
}
