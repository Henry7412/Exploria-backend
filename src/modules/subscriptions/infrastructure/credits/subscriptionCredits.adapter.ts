import { Inject, Injectable } from '@nestjs/common';

import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import { SubscriptionCreditsGranterPort } from '@/modules/subscriptions/domain/ports/subscriptionCreditsGranter.port';
import { CreditProvideEnum } from '@/Shared/Infrastructure/Common/Enum/CreditProvide.enum';
import { CreditStatusEnum } from '@/Shared/Infrastructure/Common/Enum/CreditStatus.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

@Injectable()
export class SubscriptionCreditsAdapter implements SubscriptionCreditsGranterPort {
  constructor(
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
  ) {}

  async grantForSubscription(input: {
    userId: string;
    subscriptionId: string;
    credits: number;
    createdAt: Date;
  }): Promise<void> {
    await this.credits.create({
      userId: input.userId,
      subscriptionId: input.subscriptionId,
      quantity: input.credits,
      provide: CreditProvideEnum.SUBSCRIPTION,
      status: CreditStatusEnum.CREDITED,
      active: false,
      amount: 0,
      payment: PaymentStatusEnum.REQUESTED,
      createdAt: input.createdAt,
    });
  }

  async activateForSubscription(subscriptionId: string): Promise<void> {
    await this.credits.activateBySubscriptionId?.(subscriptionId);
  }

  async cancelForSubscription(subscriptionId: string): Promise<void> {
    await this.credits.cancelBySubscriptionId?.(subscriptionId);
  }
}
