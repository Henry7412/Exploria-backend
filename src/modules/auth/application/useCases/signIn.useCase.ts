import { Inject, Injectable } from '@nestjs/common';

import {
  AuthUserNotFoundError,
  InvalidCredentialsError,
} from '@/modules/auth/domain/errors/auth.errors';
import {
  PASSWORD_HASHER,
  PasswordHasherPort,
} from '@/modules/auth/domain/ports/passwordHasher.port';
import {
  TOKEN_SERVICE,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

export interface SignInInput {
  emailOrPhone?: string;
  password?: string;
}

export interface SignInView {
  accessToken: string;
  user: {
    names: string;
    lastNames: string;
    email: string | null;
    phoneNumber: string | null;
    picture: string | null;
    role: UserRoleEnum;
  };
}

@Injectable()
export class SignInUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(PASSWORD_HASHER)
    private readonly hasher: PasswordHasherPort,
    @Inject(TOKEN_SERVICE)
    private readonly tokens: TokenServicePort,
    private readonly config: AppConfigService,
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

    const accessToken = this.tokens.sign({
      sub: user.id,
      emailOrPhone,
      role: user.role,
    });
    const publicBase = this.config.awsS3.publicUrl;

    return {
      accessToken,
      user: {
        names: user.names,
        lastNames: user.lastNames,
        email: user.email,
        phoneNumber: user.phoneNumber,
        picture:
          user.picture && publicBase ? `${publicBase}/${user.picture}` : null,
        role: user.role,
      },
    };
  }
}
