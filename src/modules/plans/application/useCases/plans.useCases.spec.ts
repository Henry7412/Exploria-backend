import { ListAvailablePlansUseCase } from '@/modules/plans/application/useCases/listAvailablePlans.useCase';
import { PlanEntity } from '@/modules/plans/domain/entities/plan.entity';
import { PlansRepositoryPort } from '@/modules/plans/domain/ports/plansRepository.port';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { BillingPeriodEnum } from '@/Shared/Infrastructure/Common/Enum/BillingPeriod.enum';
import { ClientEnum } from '@/Shared/Infrastructure/Common/Enum/Client.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';

class InMemoryPlansRepository implements PlansRepositoryPort {
  constructor(private readonly items: PlanEntity[]) {}

  findActiveById(id: string): Promise<PlanEntity | null> {
    return Promise.resolve(this.items.find((p) => p.id === id) ?? null);
  }
  findActiveByClient(client: ClientEnum): Promise<PlanEntity[]> {
    return Promise.resolve(this.items.filter((p) => p.client === client));
  }
  findActiveByNameAndClient(
    name: string,
    client: string,
  ): Promise<PlanEntity | null> {
    return Promise.resolve(
      this.items.find(
        (p) => String(p.name) === name && String(p.client) === client,
      ) ?? null,
    );
  }
}

describe('plans use cases', () => {
  it('lista solo planes activos de usuario con formato público', async () => {
    const userPlan = PlanEntity.restore({
      id: 'p1',
      name: PlanSubscriptionEnum.PLAN_MONTHLY,
      active: true,
      amount: 30,
      client: ClientEnum.USER,
      period: BillingPeriodEnum.MONTHLY,
      duration: 1,
      annual: false,
      coin: CoinTypesEnum.PEN,
      discount: 5,
      credits: 100,
    });

    const result = await new ListAvailablePlansUseCase(
      new InMemoryPlansRepository([userPlan]),
    ).execute();

    expect(result.user).toHaveLength(1);
    expect(result.user[0]._id).toBe('p1');
    expect(userPlan.calculatePrice(true)).toBe(25);
    expect(userPlan.calculatePrice(false)).toBe(30);
  });
});
