import { AuthSessionService } from '@/modules/auth/application/services/authSession.service';
import { ForgotPasswordUseCase } from '@/modules/auth/application/useCases/forgotPassword.useCase';
import { RefreshSessionUseCase } from '@/modules/auth/application/useCases/refreshSession.useCase';
import { RegisterUserUseCase } from '@/modules/auth/application/useCases/registerUser.useCase';
import { ResetPasswordUseCase } from '@/modules/auth/application/useCases/resetPassword.useCase';
import { ResolveAuthUserUseCase } from '@/modules/auth/application/useCases/resolveAuthUser.useCase';
import { SignInUseCase } from '@/modules/auth/application/useCases/signIn.useCase';
import { SignOutUseCase } from '@/modules/auth/application/useCases/signOut.useCase';
import {
  AuthUserNotFoundError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
  InvalidResetTokenError,
  UserAlreadyExistsError,
} from '@/modules/auth/domain/errors/auth.errors';
import { AuthCachePort } from '@/modules/auth/domain/ports/authCache.port';
import { MailSenderPort } from '@/modules/auth/domain/ports/mailSender.port';
import { PasswordHasherPort } from '@/modules/auth/domain/ports/passwordHasher.port';
import {
  AuthTokenPayload,
  RefreshTokenPayload,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';
import {
  CreateUserInput,
  UserEntity,
} from '@/modules/users/domain/entities/user.entity';
import { UsersRepositoryPort } from '@/modules/users/domain/ports/usersRepository.port';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

class InMemoryUsersRepo implements UsersRepositoryPort {
  private seq = 0;
  readonly users = new Map<string, UserEntity>();

  findActiveById(id: string): Promise<UserEntity | null> {
    return Promise.resolve(this.users.get(id) ?? null);
  }
  findByEmailOrPhone(emailOrPhone: string): Promise<UserEntity | null> {
    const found = [...this.users.values()].find(
      (u) => u.email === emailOrPhone || u.phoneNumber === emailOrPhone,
    );
    return Promise.resolve(found ?? null);
  }
  existsByEmailOrPhone(emailOrPhone: string): Promise<boolean> {
    return this.findByEmailOrPhone(emailOrPhone).then(Boolean);
  }
  create(input: CreateUserInput): Promise<UserEntity> {
    const id = `u${++this.seq}`;
    const entity = UserEntity.restore({
      id,
      names: input.names,
      lastNames: input.lastNames,
      zipCode: '+51',
      phoneNumber: input.phoneNumber ?? null,
      email: input.email ?? null,
      password: input.password,
      picture: null,
      dateOfBirth: null,
      nationalityId: null,
      planId: null,
      subscriptionId: null,
      interest: [],
      jobTitle: null,
      hobbies: null,
      languages: [],
      aboutMe: null,
      funFact: null,
      favoriteFoods: null,
      medicalConsiderations: null,
      voiceTones: [],
      perspectives: [],
      active: true,
      createdAt: new Date(),
      updatedAt: null,
    });
    this.users.set(id, entity);
    return Promise.resolve(entity);
  }
  updateProfile(): Promise<void> {
    return Promise.resolve();
  }
  updatePassword(userId: string, hashedPassword: string): Promise<void> {
    const existing = this.users.get(userId);
    if (existing) {
      this.users.set(
        userId,
        UserEntity.restore({ ...existing.toProps(), password: hashedPassword }),
      );
    }
    return Promise.resolve();
  }
  assignPlan(): Promise<void> {
    return Promise.resolve();
  }
  updateChatPreferences(): Promise<boolean> {
    return Promise.resolve(true);
  }
}

class InMemoryCache implements AuthCachePort {
  readonly data = new Map<string, unknown>();
  get<T>(key: string): Promise<T | null> {
    return Promise.resolve((this.data.get(key) as T) ?? null);
  }
  set(key: string, value: unknown): Promise<void> {
    this.data.set(key, value);
    return Promise.resolve();
  }
  delete(key: string): Promise<void> {
    this.data.delete(key);
    return Promise.resolve();
  }
}

class FakeHasher implements PasswordHasherPort {
  hash(plain: string): Promise<string> {
    return Promise.resolve(`hash:${plain}`);
  }
  compare(plain: string, hashed: string): Promise<boolean> {
    return Promise.resolve(hashed === `hash:${plain}`);
  }
}

class FakeTokens implements TokenServicePort {
  sign(payload: AuthTokenPayload): string {
    return `jwt:${payload.sub}`;
  }
  verify(token: string): AuthTokenPayload {
    return { sub: token.replace('jwt:', '') };
  }
  signRefresh(payload: RefreshTokenPayload): string {
    return `refresh:${payload.sub}:${payload.jti}`;
  }
  verifyRefresh(token: string): RefreshTokenPayload {
    const [kind, sub, jti] = token.split(':');
    if (kind !== 'refresh' || !sub || !jti) throw new Error('invalid');
    return { sub, jti };
  }
}

class FakeMail implements MailSenderPort {
  sent: Array<{ email: string; link: string }> = [];
  sendPasswordReset(email: string, resetLink: string): Promise<void> {
    this.sent.push({ email, link: resetLink });
    return Promise.resolve();
  }
}

const fakeConfig = {
  auth: {
    frontendUrl: 'https://app.exploria.test',
    passwordResetTtlMinutes: 15,
  },
  awsS3: { publicUrl: 'https://cdn.test' },
  jwt: { refreshTtlSeconds: 604800 },
} as unknown as AppConfigService;

describe('auth use cases', () => {
  let users: InMemoryUsersRepo;
  let cache: InMemoryCache;
  let hasher: FakeHasher;
  let tokens: FakeTokens;
  let mail: FakeMail;

  beforeEach(() => {
    users = new InMemoryUsersRepo();
    cache = new InMemoryCache();
    hasher = new FakeHasher();
    tokens = new FakeTokens();
    mail = new FakeMail();
  });

  it('registra un usuario y rechaza duplicados', async () => {
    const register = new RegisterUserUseCase(users, hasher);
    const created = await register.execute({
      names: 'Ana',
      lastNames: 'Lopez',
      emailOrPhone: 'ana@test.com',
      password: 'secret123',
    });

    expect(created.email).toBe('ana@test.com');
    await expect(
      register.execute({
        names: 'Ana',
        lastNames: 'Lopez',
        emailOrPhone: 'ana@test.com',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(UserAlreadyExistsError);
  });

  it('inicia sesión con credenciales válidas y rechaza contraseña incorrecta o usuario inexistente', async () => {
    await new RegisterUserUseCase(users, hasher).execute({
      names: 'Ana',
      lastNames: 'Lopez',
      emailOrPhone: 'ana@test.com',
      password: 'secret123',
    });

    const signIn = new SignInUseCase(
      users,
      hasher,
      new AuthSessionService(tokens, cache, fakeConfig),
    );
    const res = await signIn.execute({
      emailOrPhone: 'ana@test.com',
      password: 'secret123',
    });
    expect(res.accessToken).toBe('jwt:u1');
    expect(res.refreshToken).toMatch(/^refresh:u1:/);

    await expect(
      signIn.execute({ emailOrPhone: 'ana@test.com', password: 'wrong' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    await expect(
      signIn.execute({
        emailOrPhone: 'nobody@test.com',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(AuthUserNotFoundError);
  });

  it('flujo forgot + reset password invalida el token tras usarlo', async () => {
    await new RegisterUserUseCase(users, hasher).execute({
      names: 'Ana',
      lastNames: 'Lopez',
      emailOrPhone: 'ana@test.com',
      password: 'oldPassword',
    });

    await new ForgotPasswordUseCase(users, cache, mail, fakeConfig).execute(
      'ana@test.com',
    );
    expect(mail.sent).toHaveLength(1);
    const token = mail.sent[0].link.split('token=')[1];

    const reset = new ResetPasswordUseCase(users, cache, hasher);
    await reset.execute(token, 'newPassword123');

    const updated = await users.findByEmailOrPhone('ana@test.com');
    expect(updated?.password).toBe('hash:newPassword123');

    await expect(reset.execute(token, 'anotherPass')).rejects.toBeInstanceOf(
      InvalidResetTokenError,
    );
  });

  it('resuelve y cachea el usuario autenticado', async () => {
    await new RegisterUserUseCase(users, hasher).execute({
      names: 'Ana',
      lastNames: 'Lopez',
      emailOrPhone: 'ana@test.com',
      password: 'secret',
    });

    const resolve = new ResolveAuthUserUseCase(users, cache, fakeConfig);
    const first = await resolve.execute('ana@test.com');
    expect(first._id).toBe('u1');
    expect(cache.data.has('u1')).toBe(true);
  });

  it('rota el refresh token, rechaza reutilizarlo y lo revoca al cerrar sesión', async () => {
    await new RegisterUserUseCase(users, hasher).execute({
      names: 'Ana',
      lastNames: 'Lopez',
      emailOrPhone: 'ana@test.com',
      password: 'secret123',
    });

    const sessions = new AuthSessionService(tokens, cache, fakeConfig);
    const login = await new SignInUseCase(users, hasher, sessions).execute({
      emailOrPhone: 'ana@test.com',
      password: 'secret123',
    });

    const refresh = new RefreshSessionUseCase(tokens, users, sessions);
    const rotated = await refresh.execute(login.refreshToken);
    expect(rotated.accessToken).toBe('jwt:u1');
    expect(rotated.refreshToken).not.toBe(login.refreshToken);

    // El refresh token anterior ya fue rotado: no puede reutilizarse.
    await expect(refresh.execute(login.refreshToken)).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );
    await expect(refresh.execute('basura')).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );
    await expect(refresh.execute(undefined)).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );

    // Logout revoca el refresh token vigente.
    await new SignOutUseCase(tokens, sessions).execute(rotated.refreshToken);
    await expect(refresh.execute(rotated.refreshToken)).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );

    // Logout es idempotente.
    await expect(
      new SignOutUseCase(tokens, sessions).execute('token-invalido'),
    ).resolves.toEqual({ ok: true });
  });
});
