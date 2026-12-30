import { randomBytes } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';

import {
  AUTH_CACHE,
  AuthCachePort,
} from '@/modules/auth/domain/ports/authCache.port';
import {
  MAIL_SENDER,
  MailSenderPort,
} from '@/modules/auth/domain/ports/mailSender.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

@Injectable()
export class ForgotPasswordUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(AUTH_CACHE)
    private readonly cache: AuthCachePort,
    @Inject(MAIL_SENDER)
    private readonly mail: MailSenderPort,
    private readonly config: AppConfigService,
  ) {}

  async execute(emailOrUsername: string): Promise<{ ok: true }> {
    const user = await this.users.findByIdentifier(emailOrUsername);
    if (!user?.email) {
      return { ok: true };
    }

    const token = randomBytes(32).toString('hex');
    const { passwordResetTtlMinutes, frontendUrl } = this.config.auth;
    const key = `reset:${token}`;

    await this.cache.set(
      key,
      { userId: user.id },
      passwordResetTtlMinutes * 60,
    );

    const link = `${frontendUrl ?? ''}/auth/reset-password?token=${token}`;
    await this.mail.sendPasswordReset(user.email, link);

    return { ok: true };
  }
}
