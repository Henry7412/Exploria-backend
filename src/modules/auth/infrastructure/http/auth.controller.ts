import { Body, Controller, Post } from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';

import { ForgotPasswordUseCase } from '@/modules/auth/application/useCases/forgotPassword.useCase';
import { RefreshSessionUseCase } from '@/modules/auth/application/useCases/refreshSession.useCase';
import { RegisterUserUseCase } from '@/modules/auth/application/useCases/registerUser.useCase';
import { ResetPasswordUseCase } from '@/modules/auth/application/useCases/resetPassword.useCase';
import { SignInUseCase } from '@/modules/auth/application/useCases/signIn.useCase';
import { SignOutUseCase } from '@/modules/auth/application/useCases/signOut.useCase';
import { AuthRegisterDto } from '@/modules/auth/infrastructure/http/dto/authRegister.dto';
import { AuthSignInDto } from '@/modules/auth/infrastructure/http/dto/authSignIn.dto';
import { ForgotPasswordDto } from '@/modules/auth/infrastructure/http/dto/forgotPassword.dto';
import { RefreshTokenDto } from '@/modules/auth/infrastructure/http/dto/refreshToken.dto';
import { ResetPasswordDto } from '@/modules/auth/infrastructure/http/dto/resetPassword.dto';
import { Public } from '@/Shared/Infrastructure/Decorator/Public.decorator';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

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
  async register(@Body() body: AuthRegisterDto) {
    const response = await this.registerUser.execute(body);
    return successResponse(this.i18n, 'message.created', response);
  }

  @Public()
  @Post('sign-in')
  async signIn(@Body() body: AuthSignInDto) {
    const response = await this.signInUseCase.execute(body);
    return successResponse(this.i18n, 'validation.auth_success', response);
  }

  @Public()
  @Post('refresh')
  async refresh(@Body() body: RefreshTokenDto) {
    const response = await this.refreshSessionUseCase.execute(
      body.refreshToken,
    );
    return successResponse(this.i18n, 'validation.auth_success', response);
  }

  @Public()
  @Post('logout')
  async logout(@Body() body: RefreshTokenDto) {
    const response = await this.signOutUseCase.execute(body.refreshToken);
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
