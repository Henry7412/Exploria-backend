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
  EmailAlreadyExistsError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
  InvalidResetTokenError,
  UsernameAlreadyExistsError,
} from '@/modules/auth/domain/errors/auth.errors';
import { AuthCachePort } from '@/modules/auth/domain/ports/authCache.port';
import { MailSenderPort } from '@/modules/auth/domain/ports/mailSender.port';
import { PasswordHasherPort } from '@/modules/auth/domain/ports/passwordHasher.port';
import {
  AuthTokenPayload,
  RefreshTokenPayload,
  TokenServicePort,
} from '@/modules/auth/domain/ports/tokenService.port';
import { CreditsRepositoryPort } from '@/modules/credits/domain/ports/creditsRepository.port';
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
  findByIdentifier(identifier: string): Promise<UserEntity | null> {
    const normalized = identifier.trim().toLowerCase();
    const found = [...this.users.values()].find(
      (u) =>
        u.username === normalized ||
        u.email === normalized ||
        u.phoneNumber === normalized,
    );
    return Promise.resolve(found ?? null);
  }
  findByEmailOrPhone(emailOrPhone: string): Promise<UserEntity | null> {
    return this.findByIdentifier(emailOrPhone);
  }
  existsByUsername(username: string): Promise<boolean> {
    const normalized = username.trim().toLowerCase();
    return Promise.resolve(
      [...this.users.values()].some((u) => u.username === normalized),
    );
  }
  existsByEmail(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    return Promise.resolve(
      [...this.users.values()].some((u) => u.email === normalized),
    );
  }
  existsByEmailOrPhone(emailOrPhone: string): Promise<boolean> {
    return this.findByIdentifier(emailOrPhone).then(Boolean);
  }
  create(input: CreateUserInput): Promise<UserEntity> {
    const id = `u${++this.seq}`;
    const entity = UserEntity.restore({
      id,
      username: input.username ?? null,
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
    welcomeCredits: 20,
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

  it('registra un usuario con username y email, otorga créditos de bienvenida, inicia sesión y rechaza duplicados', async () => {
    const createCreditSpy = jest.fn().mockResolvedValue({});
    const fakeCredits = {
      create: createCreditSpy,
    } as unknown as CreditsRepositoryPort;
    const sessions = new AuthSessionService(tokens, cache, fakeConfig);

    const register = new RegisterUserUseCase(
      users,
      hasher,
      fakeCredits,
      fakeConfig,
      sessions,
    );
    const created = await register.execute({
      names: 'Ana',
      lastNames: 'Lopez',
      username: 'Ana.Lopez',
      email: 'ANA@Test.com',
      password: 'secret123',
    });

    expect(created.username).toBe('ana.lopez');
    expect(created.email).toBe('ana@test.com');
    expect(created.welcomeCredits).toBe(20);
    expect(created.accessToken).toBe('jwt:u1');
    expect(created.refreshToken).toMatch(/^refresh:u1:/);
    expect(createCreditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u1',
        quantity: 20,
        active: true,
      }),
    );

    await expect(
      register.execute({
        names: 'Ana',
        lastNames: 'Lopez',
        username: 'ana.lopez',
        email: 'otra@test.com',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(UsernameAlreadyExistsError);

    await expect(
      register.execute({
        names: 'Ana',
        lastNames: 'Lopez',
        username: 'ana2',
        email: 'ana@test.com',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(EmailAlreadyExistsError);
  });

  it('inicia sesión por username o por correo y rechaza credenciales inválidas', async () => {
    await new RegisterUserUseCase(users, hasher).execute({
      names: 'Ana',
      lastNames: 'Lopez',
      username: 'analopez',
      email: 'ana@test.com',
      password: 'secret123',
    });

    const signIn = new SignInUseCase(
      users,
      hasher,
      new AuthSessionService(tokens, cache, fakeConfig),
    );

    const byUsername = await signIn.execute({
      identifier: 'AnaLopez',
      password: 'secret123',
    });
    expect(byUsername.accessToken).toBe('jwt:u1');
    expect(byUsername.user.username).toBe('analopez');
    expect(byUsername.refreshToken).toMatch(/^refresh:u1:/);

    const byEmail = await signIn.execute({
      identifier: 'ana@test.com',
      password: 'secret123',
    });
    expect(byEmail.accessToken).toBe('jwt:u1');

    await expect(
      signIn.execute({ identifier: 'analopez', password: 'wrong' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    await expect(
      signIn.execute({
        identifier: 'nobody',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(AuthUserNotFoundError);
  });

  it('flujo forgot + reset password funciona con correo o username e invalida el token', async () => {
    await new RegisterUserUseCase(users, hasher).execute({
      names: 'Ana',
      lastNames: 'Lopez',
      username: 'analopez',
      email: 'ana@test.com',
      password: 'oldPassword',
    });

    await new ForgotPasswordUseCase(users, cache, mail, fakeConfig).execute(
      'analopez',
    );
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].email).toBe('ana@test.com');
    const token = mail.sent[0].link.split('token=')[1];

    const reset = new ResetPasswordUseCase(users, cache, hasher);
    await reset.execute(token, 'newPassword123');

    const updated = await users.findByIdentifier('analopez');
    expect(updated?.password).toBe('hash:newPassword123');

    await expect(reset.execute(token, 'anotherPass')).rejects.toBeInstanceOf(
      InvalidResetTokenError,
    );
  });

  it('resuelve y cachea el usuario autenticado usando sub (userId)', async () => {
    const created = await new RegisterUserUseCase(users, hasher).execute({
      names: 'Ana',
      lastNames: 'Lopez',
      username: 'analopez',
      email: 'ana@test.com',
      password: 'secret',
    });

    const resolve = new ResolveAuthUserUseCase(users, cache, fakeConfig);
    const first = await resolve.execute(created._id);
    expect(first._id).toBe('u1');
    expect(first.username).toBe('analopez');
    expect(cache.data.has('u1')).toBe(true);
  });

  it('rota el refresh token, rechaza reutilizarlo y lo revoca al cerrar sesión', async () => {
    await new RegisterUserUseCase(users, hasher).execute({
      names: 'Ana',
      lastNames: 'Lopez',
      username: 'analopez',
      email: 'ana@test.com',
      password: 'secret123',
    });

    const sessions = new AuthSessionService(tokens, cache, fakeConfig);
    const login = await new SignInUseCase(users, hasher, sessions).execute({
      identifier: 'analopez',
      password: 'secret123',
    });

    const refresh = new RefreshSessionUseCase(tokens, users, sessions);
    const rotated = await refresh.execute(login.refreshToken);
    expect(rotated.accessToken).toBe('jwt:u1');
    expect(rotated.refreshToken).not.toBe(login.refreshToken);

    await expect(refresh.execute(login.refreshToken)).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );
    await expect(refresh.execute('basura')).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );
    await expect(refresh.execute(undefined)).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );

    await new SignOutUseCase(tokens, sessions).execute(rotated.refreshToken);
    await expect(refresh.execute(rotated.refreshToken)).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );

    await expect(
      new SignOutUseCase(tokens, sessions).execute('token-invalido'),
    ).resolves.toEqual({ ok: true });
  });
});
