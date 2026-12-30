import { Inject, Injectable } from '@nestjs/common';

import {
  CreditGrantValidationError,
  CreditTargetUserNotFoundError,
} from '@/modules/credits/domain/errors/credit.errors';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { CreditProvideEnum } from '@/Shared/Infrastructure/Common/Enum/CreditProvide.enum';
import { CreditStatusEnum } from '@/Shared/Infrastructure/Common/Enum/CreditStatus.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

@Injectable()
export class GrantUserCreditsUseCase {
  constructor(
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(input: {
    userId: string;
    quantity: number;
    actor: { names: string; lastNames: string; picture: string };
  }): Promise<{
    creditId: string;
    quantity: number;
    availableCredits: number;
  }> {
    const qty = Math.floor(Number(input.quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 10000) {
      throw new CreditGrantValidationError(
        'La cantidad de créditos debe estar entre 1 y 10,000.',
      );
    }

    const user =
      (await this.users.findById?.(input.userId)) ??
      (await this.users.findActiveById(input.userId));
    if (!user) {
      throw new CreditTargetUserNotFoundError();
    }

    const now = new Date();
    const created = await this.credits.create({
      userId: user.id,
      quantity: qty,
      provide: CreditProvideEnum.EARNED,
      status: CreditStatusEnum.CREDITED,
      active: true,
      amount: 0,
      payment: PaymentStatusEnum.PAID,
      createdAt: now,
    });

    await this.credits.appendSaleLog(created.id, {
      status: CreditStatusEnum.CREDITED,
      provide: CreditProvideEnum.EARNED,
      quantity: qty,
      createdAt: now,
      createdBy: input.actor,
    });

    const balance = await this.credits.getUserBalance(user.id);

    return {
      creditId: created.id,
      quantity: qty,
      availableCredits: balance.availableCredits,
    };
  }
}
