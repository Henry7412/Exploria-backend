import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { I18nService } from 'nestjs-i18n';

import { ForgotPasswordUseCase } from '@/modules/auth/application/useCases/forgotPassword.useCase';
import { RefreshSessionUseCase } from '@/modules/auth/application/useCases/refreshSession.useCase';
import { RegisterUserUseCase } from '@/modules/auth/application/useCases/registerUser.useCase';
import { ResetPasswordUseCase } from '@/modules/auth/application/useCases/resetPassword.useCase';
import { type CachedAuthUser } from '@/modules/auth/application/useCases/resolveAuthUser.useCase';
import { SignInUseCase } from '@/modules/auth/application/useCases/signIn.useCase';
import { SignOutUseCase } from '@/modules/auth/application/useCases/signOut.useCase';
import { AuthRegisterDto } from '@/modules/auth/infrastructure/http/dto/authRegister.dto';
import { AuthSignInDto } from '@/modules/auth/infrastructure/http/dto/authSignIn.dto';
import { ForgotPasswordDto } from '@/modules/auth/infrastructure/http/dto/forgotPassword.dto';
import { RefreshTokenDto } from '@/modules/auth/infrastructure/http/dto/refreshToken.dto';
import { ResetPasswordDto } from '@/modules/auth/infrastructure/http/dto/resetPassword.dto';
import { Public } from '@/Shared/Infrastructure/Decorator/Public.decorator';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

const ACCESS_COOKIE_NAME = 'exploria_access_token';
const REFRESH_COOKIE_NAME = 'exploria_refresh_token';

type RequestWithAuth = FastifyRequest & {
  user?: CachedAuthUser;
  cookies?: Record<string, string | undefined>;
};

function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

function setSessionCookies(
  reply: FastifyReply,
  accessToken?: string,
  refreshToken?: string,
): void {
  const options = getSessionCookieOptions();
  if (accessToken) {
    reply.setCookie(ACCESS_COOKIE_NAME, accessToken, options);
  }
  if (refreshToken) {
    reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, options);
  }
}

function clearSessionCookies(reply: FastifyReply): void {
  const options = { ...getSessionCookieOptions(), maxAge: 0 };
  reply.setCookie(ACCESS_COOKIE_NAME, '', options);
  reply.setCookie(REFRESH_COOKIE_NAME, '', options);
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerUser: RegisterUserUseCase,
    private readonly signInUseCase: SignInUseCase,
    private readonly forgotPasswordUseCase: ForgotPasswordUseCase,
    private readonly resetPasswordUseCase: ResetPasswordUseCase,
    private readonly refreshSessionUseCase: RefreshSessionUseCase,
    private readonly signOutUseCase: SignOutUseCase,
    private readonly i18n: I18nService,
  ) {}

  @Public()
  @Post('register')
  async register(
    @Body() body: AuthRegisterDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const response = await this.registerUser.execute(body);
    setSessionCookies(reply, response.accessToken, response.refreshToken);
    return successResponse(this.i18n, 'message.created', response);
  }

  @Public()
  @Post('sign-in')
  async signIn(
    @Body() body: AuthSignInDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const response = await this.signInUseCase.execute(body);
    setSessionCookies(reply, response.accessToken, response.refreshToken);
    return successResponse(this.i18n, 'validation.auth_success', response);
  }

  @Get('me')
  me(@Req() request: RequestWithAuth) {
    const user = request.user;
    if (!user?._id) {
      throw new UnauthorizedException(
        'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.',
      );
    }

    return successResponse(this.i18n, 'validation.auth_success', {
      id: user._id,
      username: user.username,
      names: user.names,
      lastNames: user.lastNames,
      role: user.role,
    });
  }

  @Public()
  @Post('refresh')
  async refresh(
    @Body() body: RefreshTokenDto,
    @Req() request: RequestWithAuth,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const refreshToken =
      body?.refreshToken || request.cookies?.[REFRESH_COOKIE_NAME];
    const response = await this.refreshSessionUseCase.execute(refreshToken);
    setSessionCookies(reply, response.accessToken, response.refreshToken);
    return successResponse(this.i18n, 'validation.auth_success', response);
  }

  @Public()
  @Post('logout')
  async logout(
    @Body() body: RefreshTokenDto,
    @Req() request: RequestWithAuth,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const refreshToken =
      body?.refreshToken || request.cookies?.[REFRESH_COOKIE_NAME];
    const response = await this.signOutUseCase.execute(refreshToken);
    clearSessionCookies(reply);
    return successResponse(this.i18n, 'message.updated', response);
  }

  @Public()
  @Post('forgot-password')
  async forgotPassword(@Body() body: ForgotPasswordDto) {
    const response = await this.forgotPasswordUseCase.execute(body.email);
    return successResponse(this.i18n, 'message.updated', response);
  }

  @Public()
  @Post('reset-password')
  async resetPassword(@Body() body: ResetPasswordDto) {
    const response = await this.resetPasswordUseCase.execute(
      body.token,
      body.newPassword,
    );
    return successResponse(this.i18n, 'message.updated', response);
  }
}
