import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { NotificationEntity } from '@/modules/notifications/domain/entities/notification.entity';
import { NotificationsRepositoryPort } from '@/modules/notifications/domain/ports/notificationsRepository.port';
import { PlanEntity } from '@/modules/plans/domain/entities/plan.entity';
import { PlanNotAvailableError } from '@/modules/plans/domain/errors/planNotAvailable.error';
import { PlansRepositoryPort } from '@/modules/plans/domain/ports/plansRepository.port';
import { CancelPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/cancelPlanSubscription.useCase';
import { ExpireSubscriptionsUseCase } from '@/modules/subscriptions/application/useCases/expireSubscriptions.useCase';
import { MarkPlanPaidUseCase } from '@/modules/subscriptions/application/useCases/markPlanPaid.useCase';
import { RequestPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/requestPlanSubscription.useCase';
import {
  CreateSubscriptionInput,
  SubscriptionActor,
  SubscriptionEntity,
} from '@/modules/subscriptions/domain/entities/subscription.entity';
import { SubscriptionCreditsGranterPort } from '@/modules/subscriptions/domain/ports/subscriptionCreditsGranter.port';
import {
  PagedUserPlans,
  SubscriptionsRepositoryPort,
} from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import {
  AssignUserPlanInput,
  UserEntity,
} from '@/modules/users/domain/entities/user.entity';
import { UsersRepositoryPort } from '@/modules/users/domain/ports/usersRepository.port';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { BillingPeriodEnum } from '@/Shared/Infrastructure/Common/Enum/BillingPeriod.enum';
import { ClientEnum } from '@/Shared/Infrastructure/Common/Enum/Client.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';
import { SubscriptionStatusEnum } from '@/Shared/Infrastructure/Common/Enum/SubscriptionStatus.enum';

const makePlan = (id: string, name: PlanSubscriptionEnum, credits = 50) =>
  PlanEntity.restore({
    id,
    name,
    active: true,
    amount: 30,
    client: ClientEnum.USER,
    period: BillingPeriodEnum.MONTHLY,
    duration: 1,
    annual: false,
    coin: CoinTypesEnum.PEN,
    discount: 5,
    credits,
  });

class InMemoryPlans implements PlansRepositoryPort {
  constructor(private readonly list: PlanEntity[]) {}
  findActiveById(id: string) {
    return Promise.resolve(this.list.find((p) => p.id === id) ?? null);
  }
  findActiveByClient(client: ClientEnum) {
    return Promise.resolve(this.list.filter((p) => p.client === client));
  }
  findActiveByNameAndClient(name: string, client: string) {
    return Promise.resolve(
      this.list.find(
        (p) => String(p.name) === name && String(p.client) === client,
      ) ?? null,
    );
  }
}

class InMemorySubscriptions implements SubscriptionsRepositoryPort {
  private seq = 0;
  readonly items = new Map<string, SubscriptionEntity>();

  findById(id: string) {
    return Promise.resolve(this.items.get(id) ?? null);
  }
  findActiveByUser(userId: string) {
    const found = [...this.items.values()].find(
      (s) => s.userId === userId && s.status === SubscriptionStatusEnum.ACTIVE,
    );
    return Promise.resolve(found ?? null);
  }
  findExpired() {
    return Promise.resolve(
      [...this.items.values()].filter(
        (s) => s.status === SubscriptionStatusEnum.ACTIVE,
      ),
    );
  }
  findExpiringInDays() {
    return Promise.resolve([]);
  }
  generateOrderCode() {
    return Promise.resolve(String(this.seq + 1).padStart(6, '0'));
  }
  create(input: CreateSubscriptionInput) {
    const id = `s${++this.seq}`;
    const entity = SubscriptionEntity.restore({
      id,
      ...input,
      createdAt: input.startDate,
      updatedAt: null,
    });
    this.items.set(id, entity);
    return Promise.resolve(entity);
  }
  updateStatus(id: string, status: SubscriptionStatusEnum, planId?: string) {
    const existing = this.items.get(id);
    if (existing) {
      const p = existing.toProps();
      this.items.set(
        id,
        SubscriptionEntity.restore({
          ...p,
          status,
          ...(planId ? { planId } : {}),
        }),
      );
    }
    return Promise.resolve();
  }
  markPayment(
    id: string,
    payment: PaymentStatusEnum,
    actor: SubscriptionActor,
    file?: string,
  ) {
    const existing = this.items.get(id);
    if (!existing) return Promise.resolve(null);
    const updated = SubscriptionEntity.restore({
      ...existing.toProps(),
      payment,
      updatedBy: actor,
      ...(file ? { file } : {}),
    });
    this.items.set(id, updated);
    return Promise.resolve(updated);
  }
  listPaginatedUserPlans(): Promise<PagedUserPlans> {
    return Promise.resolve({ data: [], total: 0 });
  }
}

class SpyUsers implements UsersRepositoryPort {
  assigned: Array<{ userId: string; input: AssignUserPlanInput }> = [];
  findActiveById(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  findByEmailOrPhone(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  existsByEmailOrPhone() {
    return Promise.resolve(false);
  }
  create(): Promise<UserEntity> {
    throw new Error('not used');
  }
  updateProfile() {
    return Promise.resolve();
  }
  updatePassword() {
    return Promise.resolve();
  }
  assignPlan(userId: string, input: AssignUserPlanInput) {
    this.assigned.push({ userId, input });
    return Promise.resolve();
  }
  updateChatPreferences() {
    return Promise.resolve(true);
  }
}

class SpyNotifications implements NotificationsRepositoryPort {
  saved: NotificationEntity[] = [];
  saveMany(n: NotificationEntity[]) {
    this.saved.push(...n);
    return Promise.resolve();
  }
}

class SpyCreditsGranter implements SubscriptionCreditsGranterPort {
  granted: Array<{ userId: string; subscriptionId: string; credits: number }> =
    [];
  grantForSubscription(input: {
    userId: string;
    subscriptionId: string;
    credits: number;
    createdAt: Date;
  }) {
    this.granted.push(input);
    return Promise.resolve();
  }
}

const actor: SubscriptionActor = {
  names: 'Ana',
  lastNames: 'Lopez',
  picture: null,
};

describe('subscriptions use cases', () => {
  const free = makePlan('p-free', PlanSubscriptionEnum.PLAN_FREE, 0);
  const weekly = makePlan('p-week', PlanSubscriptionEnum.PLAN_WEEKLY, 30);
  const monthly = makePlan('p-month', PlanSubscriptionEnum.PLAN_MONTHLY, 100);

  it('solicita plan, acredita créditos y al subir de nivel pausa el anterior', async () => {
    const plans = new InMemoryPlans([free, weekly, monthly]);
    const subs = new InMemorySubscriptions();
    const users = new SpyUsers();
    const notifs = new SpyNotifications();
    const granter = new SpyCreditsGranter();
    const useCase = new RequestPlanSubscriptionUseCase(
      plans,
      subs,
      users,
      granter,
      new CreateNotificationsUseCase(notifs),
    );

    const first = await useCase.execute({
      userId: 'u1',
      planId: 'p-week',
      annual: true,
      actor,
    });
    expect(first.orderCode).toBe('000001');
    expect(subs.items.get('s1')?.toProps().amount).toBe(25);
    expect(granter.granted).toHaveLength(1);

    // Mismo nivel → error
    await expect(
      useCase.execute({ userId: 'u1', planId: 'p-week', annual: false, actor }),
    ).rejects.toBeInstanceOf(PlanNotAvailableError);

    // Upgrade → pausa s1 y crea s2 activa
    await useCase.execute({
      userId: 'u1',
      planId: 'p-month',
      annual: false,
      actor,
    });
    expect(subs.items.get('s1')?.status).toBe(SubscriptionStatusEnum.PAUSED);
    expect(subs.items.get('s2')?.status).toBe(SubscriptionStatusEnum.ACTIVE);
  });

  it('marca pago, cancela y expira suscripciones pasando al plan gratis', async () => {
    const plans = new InMemoryPlans([free, weekly]);
    const subs = new InMemorySubscriptions();
    const users = new SpyUsers();
    const notifs = new SpyNotifications();
    const createNotifs = new CreateNotificationsUseCase(notifs);

    await subs.create({
      userId: 'u1',
      planId: 'p-week',
      status: SubscriptionStatusEnum.ACTIVE,
      payment: PaymentStatusEnum.REQUESTED,
      coin: CoinTypesEnum.PEN,
      startDate: new Date(),
      endDate: new Date(),
      amount: 30,
      annual: false,
      orderCode: '000001',
      createdBy: actor,
    });

    await new MarkPlanPaidUseCase(subs, plans, users, createNotifs).execute({
      subscriptionId: 's1',
      actorId: 'admin',
      actor,
      file: 'voucher.png',
    });
    expect(subs.items.get('s1')?.toProps().payment).toBe(
      PaymentStatusEnum.PAID,
    );
    expect(users.assigned[0]).toEqual({
      userId: 'u1',
      input: { subscriptionId: 's1', planId: 'p-week' },
    });

    await new CancelPlanSubscriptionUseCase(subs, plans, createNotifs).execute(
      's1',
      'admin',
      actor,
    );
    expect(subs.items.get('s1')?.toProps().payment).toBe(
      PaymentStatusEnum.CANCELED,
    );

    const expiredCount = await new ExpireSubscriptionsUseCase(
      subs,
      plans,
      users,
    ).execute();
    expect(expiredCount).toBe(1);
    expect(subs.items.get('s1')?.status).toBe(SubscriptionStatusEnum.EXPIRED);
    expect(subs.items.get('s1')?.planId).toBe('p-free');
  });
});
