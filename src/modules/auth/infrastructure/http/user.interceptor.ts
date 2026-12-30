import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
  UnauthorizedException,
} from '@nestjs/common';

import { ResolveAuthUserUseCase } from '@/modules/auth/application/useCases/resolveAuthUser.useCase';
import {
  TOKEN_SERVICE,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';

@Injectable()
export class UserInterceptor implements NestInterceptor {
  constructor(
    @Inject(TOKEN_SERVICE)
    private readonly tokens: TokenServicePort,
    private readonly resolveAuthUser: ResolveAuthUserUseCase,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'] as string | undefined;
    const token = authHeader?.replace(/^Bearer\s+/i, '');

    if (!token) {
      return next.handle();
    }

    try {
      const payload = this.tokens.verify(token);
      request.user = await this.resolveAuthUser.execute(
        payload.emailOrPhone ?? '',
      );
    } catch {
      throw new UnauthorizedException(
        'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.',
      );
    }

    return next.handle();
  }
}
