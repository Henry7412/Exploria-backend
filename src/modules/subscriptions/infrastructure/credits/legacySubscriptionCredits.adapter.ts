import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';

import { BackOfficeCreditsRepository } from '@/Application/BackOffice/Credits/Infrastructure/Repositories/BackOfficeCredits.repository';
import { SubscriptionCreditsGranterPort } from '@/modules/subscriptions/domain/ports/subscriptionCreditsGranter.port';
import { CreditProvideEnum } from '@/Shared/Infrastructure/Common/Enum/CreditProvide.enum';
import { CreditStatusEnum } from '@/Shared/Infrastructure/Common/Enum/CreditStatus.enum';

/**
 * Puente temporal hacia el repositorio legacy de créditos; en el Paso 3.5 se
 * reemplazará por `CREDITS_REPOSITORY`.
 */
@Injectable()
export class LegacySubscriptionCreditsAdapter implements SubscriptionCreditsGranterPort {
  constructor(
    private readonly backOfficeCredits: BackOfficeCreditsRepository,
  ) {}

  async grantForSubscription(input: {
    userId: string;
    subscriptionId: string;
    credits: number;
    createdAt: Date;
  }): Promise<void> {
    await this.backOfficeCredits.create({
      userId: new Types.ObjectId(input.userId),
      subscriptionId: new Types.ObjectId(input.subscriptionId),
      quantity: input.credits,
      provide: CreditProvideEnum.SUBSCRIPTION,
      status: CreditStatusEnum.CREDITED,
      active: false,
      amount: 0,
      createdAt: input.createdAt,
    });
  }
}
