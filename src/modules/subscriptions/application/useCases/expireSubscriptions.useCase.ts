import { Inject, Injectable } from '@nestjs/common';

import {
  PLANS_REPOSITORY,
  PlansRepositoryPort,
} from '@/modules/plans/domain/ports/plansRepository.port';
import {
  SUBSCRIPTIONS_REPOSITORY,
  SubscriptionsRepositoryPort,
} from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { ClientEnum } from '@/Shared/Infrastructure/Common/Enum/Client.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';
import { SubscriptionStatusEnum } from '@/Shared/Infrastructure/Common/Enum/SubscriptionStatus.enum';

@Injectable()
export class ExpireSubscriptionsUseCase {
  constructor(
    @Inject(SUBSCRIPTIONS_REPOSITORY)
    private readonly subscriptions: SubscriptionsRepositoryPort,
    @Inject(PLANS_REPOSITORY)
    private readonly plans: PlansRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(now = new Date()): Promise<number> {
    const expired = await this.subscriptions.findExpired(now);
    const userSubs = expired.filter((sub) => Boolean(sub.userId && sub.id));
    if (userSubs.length === 0) return 0;

    const freePlan = await this.plans.findActiveByNameAndClient(
      PlanSubscriptionEnum.PLAN_FREE,
      ClientEnum.USER,
    );
    if (!freePlan) return 0;

    for (const sub of userSubs) {
      if (!sub.id || !sub.userId) continue;

      await this.subscriptions.updateStatus(
        sub.id,
        SubscriptionStatusEnum.EXPIRED,
        freePlan.id,
      );
      await this.users.assignPlan(sub.userId, { planId: freePlan.id });
    }

    return userSubs.length;
  }
}
