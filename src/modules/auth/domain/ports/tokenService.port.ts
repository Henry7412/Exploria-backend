export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');

export interface AuthTokenPayload {
  sub: string;
  emailOrPhone?: string;
}

export interface TokenServicePort {
  sign(payload: AuthTokenPayload): string;
  verify(token: string): AuthTokenPayload;
}
