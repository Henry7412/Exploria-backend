import { Inject, Injectable, Optional } from '@nestjs/common';

import { AuthSessionService } from '@/modules/auth/application/services/authSession.service';
import {
  EmailAlreadyExistsError,
  UsernameAlreadyExistsError,
} from '@/modules/auth/domain/errors/auth.errors';
import {
  PASSWORD_HASHER,
  PasswordHasherPort,
} from '@/modules/auth/domain/ports/passwordHasher.port';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import {
  PLANS_REPOSITORY,
  PlansRepositoryPort,
} from '@/modules/plans/domain/ports/plansRepository.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { ClientEnum } from '@/Shared/Infrastructure/Common/Enum/Client.enum';
import { CreditProvideEnum } from '@/Shared/Infrastructure/Common/Enum/CreditProvide.enum';
import { CreditStatusEnum } from '@/Shared/Infrastructure/Common/Enum/CreditStatus.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

export interface RegisterUserInput {
  names: string;
  lastNames: string;
  username: string;
  email: string;
  phoneNumber?: string;
  password: string;
}

export interface RegisteredUserView {
  _id: string;
  username: string | null;
  names: string;
  lastNames: string;
  email: string | null;
  phoneNumber: string | null;
  welcomeCredits: number;
  accessToken?: string;
  refreshToken?: string;
  createdAt: Date;
}

@Injectable()
export class RegisterUserUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(PASSWORD_HASHER)
    private readonly hasher: PasswordHasherPort,
    @Optional()
    @Inject(CREDITS_REPOSITORY)
    private readonly credits?: CreditsRepositoryPort,
    @Optional()
    private readonly config?: AppConfigService,
    @Optional()
    private readonly sessions?: AuthSessionService,
    @Optional()
    @Inject(PLANS_REPOSITORY)
    private readonly plans?: PlansRepositoryPort,
  ) {}

  async execute(input: RegisterUserInput): Promise<RegisteredUserView> {
    const username = input.username.trim().toLowerCase();
    const email = input.email.trim().toLowerCase();

    if (await this.users.existsByUsername(username)) {
      throw new UsernameAlreadyExistsError();
    }

    if (await this.users.existsByEmail(email)) {
      throw new EmailAlreadyExistsError();
    }

    const hashedPassword = await this.hasher.hash(input.password);

    const created = await this.users.create({
      username,
      names: input.names.trim(),
      lastNames: input.lastNames.trim(),
      email,
      phoneNumber: input.phoneNumber?.trim() || null,
      password: hashedPassword,
    });

    // Asignar Plan Gratuito por defecto al registrarse.
    if (this.plans) {
      const freePlan = await this.plans.findActiveByNameAndClient(
        PlanSubscriptionEnum.PLAN_FREE,
        ClientEnum.USER,
      );
      if (freePlan?.id) {
        await this.users.assignPlan(created.id, { planId: freePlan.id });
      }
    }

    const welcomeCredits = this.config?.auth.welcomeCredits ?? 20;
    let grantedCredits = 0;
    if (this.credits && welcomeCredits > 0) {
      await this.credits.create({
        userId: created.id,
        quantity: welcomeCredits,
        provide: CreditProvideEnum.EARNED,
        status: CreditStatusEnum.CREDITED,
        active: true,
        amount: 0,
        createdAt: new Date(),
      });
      grantedCredits = welcomeCredits;
    }

    const session = this.sessions
      ? await this.sessions.issue(created, username)
      : null;

    const props = created.toProps();
    return {
      _id: props.id,
      username: props.username ?? null,
      names: props.names,
      lastNames: props.lastNames,
      email: props.email,
      phoneNumber: props.phoneNumber,
      welcomeCredits: grantedCredits,
      ...(session && {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      }),
      createdAt: props.createdAt,
    };
  }
}
