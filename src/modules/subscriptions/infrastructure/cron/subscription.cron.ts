import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { ExpireSubscriptionsUseCase } from '@/modules/subscriptions/application/useCases/expireSubscriptions.useCase';
import { NotifyExpiringSubscriptionsUseCase } from '@/modules/subscriptions/application/useCases/notifyExpiringSubscriptions.useCase';

@Injectable()
export class SubscriptionCron {
  constructor(
    private readonly expireSubscriptions: ExpireSubscriptionsUseCase,
    private readonly notifyExpiring: NotifyExpiringSubscriptionsUseCase,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async handleExpiredSubscriptions(): Promise<void> {
    await this.expireSubscriptions.execute();
  }

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async handleSubscriptionDueToExpire(): Promise<void> {
    await this.notifyExpiring.execute(3);
  }
}
