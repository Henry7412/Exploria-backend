import { Inject, Injectable } from '@nestjs/common';

import { PlanEntity } from '@/modules/plans/domain/entities/plan.entity';
import {
  PLANS_REPOSITORY,
  PlansRepositoryPort,
} from '@/modules/plans/domain/ports/plansRepository.port';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { BillingPeriodEnum } from '@/Shared/Infrastructure/Common/Enum/BillingPeriod.enum';
import { ClientEnum } from '@/Shared/Infrastructure/Common/Enum/Client.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';

export interface PublicPlanView {
  _id: string;
  name: PlanSubscriptionEnum;
  amount: number;
  client: ClientEnum;
  period: BillingPeriodEnum;
  duration: number;
  annual: boolean;
  coin: CoinTypesEnum;
  discount: number;
  credits: number;
}

const toPublicPlanView = (plan: PlanEntity): PublicPlanView => ({
  _id: plan.id,
  name: plan.name,
  amount: plan.amount,
  client: plan.client,
  period: plan.period,
  duration: plan.duration,
  annual: plan.annual,
  coin: plan.coin,
  discount: plan.discount,
  credits: plan.credits,
});

@Injectable()
export class ListAvailablePlansUseCase {
  constructor(
    @Inject(PLANS_REPOSITORY)
    private readonly plans: PlansRepositoryPort,
  ) {}

  async execute(): Promise<{ user: PublicPlanView[] }> {
    const userPlans = await this.plans.findActiveByClient(ClientEnum.USER);
    return { user: userPlans.map(toPublicPlanView) };
  }
}
