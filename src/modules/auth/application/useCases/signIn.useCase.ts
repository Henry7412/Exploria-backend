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
  identifier?: string;
  username?: string;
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
    const identifier = (
      input.identifier ??
      input.username ??
      input.emailOrPhone ??
      ''
    )
      .trim()
      .toLowerCase();

    if (!identifier) throw new AuthUserNotFoundError();

    const user = await this.users.findByIdentifier(identifier);
    if (!user) throw new AuthUserNotFoundError();

    if (!user.password || !input.password) {
      throw new InvalidCredentialsError();
    }

    const valid = await this.hasher.compare(input.password, user.password);
    if (!valid) throw new InvalidCredentialsError();

    return this.sessions.issue(user, identifier);
  }
}
