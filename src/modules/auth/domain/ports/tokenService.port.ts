import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';

export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');

export interface AuthTokenPayload {
  sub: string;
  emailOrPhone?: string;
  role?: UserRoleEnum;
}

export interface TokenServicePort {
  sign(payload: AuthTokenPayload): string;
  verify(token: string): AuthTokenPayload;
}
