import { Inject, Injectable } from '@nestjs/common';

import { UserAlreadyExistsError } from '@/modules/auth/domain/errors/auth.errors';
import {
  PASSWORD_HASHER,
  PasswordHasherPort,
} from '@/modules/auth/domain/ports/passwordHasher.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

export interface RegisterUserInput {
  names: string;
  lastNames: string;
  emailOrPhone?: string;
  password?: string;
}

export interface RegisteredUserView {
  _id: string;
  names: string;
  lastNames: string;
  email: string | null;
  phoneNumber: string | null;
  createdAt: Date;
}

@Injectable()
export class RegisterUserUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(PASSWORD_HASHER)
    private readonly hasher: PasswordHasherPort,
  ) {}

  async execute(input: RegisterUserInput): Promise<RegisteredUserView> {
    const emailOrPhone = input.emailOrPhone ?? '';
    if (emailOrPhone) {
      const exists = await this.users.existsByEmailOrPhone(emailOrPhone);
      if (exists) throw new UserAlreadyExistsError();
    }

    const hashedPassword = input.password
      ? await this.hasher.hash(input.password)
      : '';

    const isEmail = emailOrPhone.includes('@');
    const created = await this.users.create({
      names: input.names,
      lastNames: input.lastNames,
      email: isEmail ? emailOrPhone : null,
      phoneNumber: !isEmail && emailOrPhone ? emailOrPhone : null,
      password: hashedPassword,
    });

    const props = created.toProps();
    return {
      _id: props.id,
      names: props.names,
      lastNames: props.lastNames,
      email: props.email,
      phoneNumber: props.phoneNumber,
      createdAt: props.createdAt,
    };
  }
}
