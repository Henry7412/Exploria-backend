import { Inject, Injectable } from '@nestjs/common';

import {
  PlanCapabilities,
  resolvePlanCapabilities,
} from '@/modules/plans/domain/planCapabilities';
import {
  PLANS_REPOSITORY,
  PlansRepositoryPort,
} from '@/modules/plans/domain/ports/plansRepository.port';
import {
  SUBSCRIPTIONS_REPOSITORY,
  SubscriptionsRepositoryPort,
} from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';
import { SubscriptionStatusEnum } from '@/Shared/Infrastructure/Common/Enum/SubscriptionStatus.enum';

@Injectable()
export class GetUserCapabilitiesUseCase {
  constructor(
    @Inject(SUBSCRIPTIONS_REPOSITORY)
    private readonly subscriptions: SubscriptionsRepositoryPort,
    @Inject(PLANS_REPOSITORY)
    private readonly plans: PlansRepositoryPort,
  ) {}

  async execute(userId?: string | null): Promise<PlanCapabilities> {
    if (!userId) {
      return resolvePlanCapabilities('PLAN_FREE', null);
    }

    const activeSub = this.subscriptions.findActivePaidByUser
      ? await this.subscriptions.findActivePaidByUser(userId)
      : await this.subscriptions.findActiveByUser(userId);

    if (!activeSub || !activeSub.planId) {
      return resolvePlanCapabilities('PLAN_FREE', null);
    }

    const props = activeSub.toProps();
    const now = new Date();
    const isPaidAndActive =
      props.status === SubscriptionStatusEnum.ACTIVE &&
      props.payment === PaymentStatusEnum.PAID &&
      (!props.endDate || props.endDate > now);

    if (!isPaidAndActive) {
      return resolvePlanCapabilities('PLAN_FREE', null);
    }

    const plan = await this.plans.findActiveById(activeSub.planId);
    if (!plan) {
      return resolvePlanCapabilities('PLAN_FREE', null);
    }

    return resolvePlanCapabilities(plan.name, props.endDate ?? null);
  }
}
