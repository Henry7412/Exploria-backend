import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';

import { AuthSessionService } from '@/modules/auth/application/services/authSession.service';
import { ForgotPasswordUseCase } from '@/modules/auth/application/useCases/forgotPassword.useCase';
import { RefreshSessionUseCase } from '@/modules/auth/application/useCases/refreshSession.useCase';
import { RegisterUserUseCase } from '@/modules/auth/application/useCases/registerUser.useCase';
import { ResetPasswordUseCase } from '@/modules/auth/application/useCases/resetPassword.useCase';
import { ResolveAuthUserUseCase } from '@/modules/auth/application/useCases/resolveAuthUser.useCase';
import { SignInUseCase } from '@/modules/auth/application/useCases/signIn.useCase';
import { SignOutUseCase } from '@/modules/auth/application/useCases/signOut.useCase';
import { AUTH_CACHE } from '@/modules/auth/domain/ports/authCache.port';
import { MAIL_SENDER } from '@/modules/auth/domain/ports/mailSender.port';
import { PASSWORD_HASHER } from '@/modules/auth/domain/ports/passwordHasher.port';
import { TOKEN_SERVICE } from '@/modules/auth/domain/ports/tokenService.port';
import { RedisAuthCacheAdapter } from '@/modules/auth/infrastructure/cache/redisAuthCache.adapter';
import { AuthController } from '@/modules/auth/infrastructure/http/auth.controller';
import { UserInterceptor } from '@/modules/auth/infrastructure/http/user.interceptor';
import { SmtpMailSenderAdapter } from '@/modules/auth/infrastructure/mail/smtpMailSender.adapter';
import { BcryptPasswordHasher } from '@/modules/auth/infrastructure/security/bcryptPasswordHasher';
import { JwtStrategy } from '@/modules/auth/infrastructure/security/jwt.strategy';
import { JwtTokenService } from '@/modules/auth/infrastructure/security/jwtTokenService';
import { CreditsModule } from '@/modules/credits/credits.module';
import { PlansModule } from '@/modules/plans/plans.module';
import { UsersModule } from '@/modules/users/users.module';
import { RedisConfigMain } from '@/Shared/Infrastructure/Config/Redis/RedisConfig.main';
import { JwtModule } from '@/Shared/Infrastructure/Jwt/Jwt.module';
import { MailService } from '@/Shared/Infrastructure/Mail/Mail.service';

@Module({
  imports: [
    JwtModule,
    UsersModule,
    CreditsModule,
    PlansModule,
    RedisConfigMain,
  ],
  controllers: [AuthController],
  providers: [
    RegisterUserUseCase,
    SignInUseCase,
    ForgotPasswordUseCase,
    ResetPasswordUseCase,
    ResolveAuthUserUseCase,
    AuthSessionService,
    RefreshSessionUseCase,
    SignOutUseCase,
    JwtStrategy,
    MailService,
    { provide: PASSWORD_HASHER, useClass: BcryptPasswordHasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    { provide: AUTH_CACHE, useClass: RedisAuthCacheAdapter },
    { provide: MAIL_SENDER, useClass: SmtpMailSenderAdapter },
    { provide: APP_INTERCEPTOR, useClass: UserInterceptor },
  ],
  exports: [MAIL_SENDER],
})
export class AuthModule {}
