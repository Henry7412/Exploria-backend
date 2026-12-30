import { Inject, Injectable } from '@nestjs/common';

import {
  AuthSessionService,
  AuthSessionView,
} from '@/modules/auth/application/services/authSession.service';
import {
  AuthUserNotFoundError,
  InvalidCredentialsError,
} from '@/modules/auth/domain/errors/auth.errors';
import {
  PASSWORD_HASHER,
  PasswordHasherPort,
} from '@/modules/auth/domain/ports/passwordHasher.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

export interface SignInInput {
  emailOrPhone?: string;
  password?: string;
}

export type SignInView = AuthSessionView;

@Injectable()
export class SignInUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(PASSWORD_HASHER)
    private readonly hasher: PasswordHasherPort,
    private readonly sessions: AuthSessionService,
  ) {}

  async execute(input: SignInInput): Promise<SignInView> {
    const emailOrPhone = input.emailOrPhone ?? '';
    const user = await this.users.findByEmailOrPhone(emailOrPhone);
    if (!user) throw new AuthUserNotFoundError();

    if (!user.password || !input.password) {
      throw new InvalidCredentialsError();
    }

    const valid = await this.hasher.compare(input.password, user.password);
    if (!valid) throw new InvalidCredentialsError();

    return this.sessions.issue(user, emailOrPhone);
  }
}
