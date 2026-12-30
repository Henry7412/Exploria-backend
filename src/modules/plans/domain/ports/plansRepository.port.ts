import { PlanEntity } from '@/modules/plans/domain/entities/plan.entity';
import { ClientEnum } from '@/Shared/Infrastructure/Common/Enum/Client.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';

export const PLANS_REPOSITORY = Symbol('PLANS_REPOSITORY');

export interface PlansRepositoryPort {
  findActiveById(id: string): Promise<PlanEntity | null>;
  findActiveByClient(client: ClientEnum): Promise<PlanEntity[]>;
  findActiveByNameAndClient(
    name: PlanSubscriptionEnum | string,
    client: ClientEnum | string,
  ): Promise<PlanEntity | null>;
}
