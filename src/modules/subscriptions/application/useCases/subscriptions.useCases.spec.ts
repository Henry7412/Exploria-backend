import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { NotificationEntity } from '@/modules/notifications/domain/entities/notification.entity';
import { NotificationsRepositoryPort } from '@/modules/notifications/domain/ports/notificationsRepository.port';
import { PlanEntity } from '@/modules/plans/domain/entities/plan.entity';
import { PlanNotAvailableError } from '@/modules/plans/domain/errors/planNotAvailable.error';
import { PlansRepositoryPort } from '@/modules/plans/domain/ports/plansRepository.port';
import { CancelPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/cancelPlanSubscription.useCase';
import { ExpireSubscriptionsUseCase } from '@/modules/subscriptions/application/useCases/expireSubscriptions.useCase';
import { GetUserCapabilitiesUseCase } from '@/modules/subscriptions/application/useCases/getUserCapabilities.useCase';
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
  findActivePaidByUser(userId: string) {
    const now = new Date();
    const found = [...this.items.values()].find((s) => {
      const p = s.toProps();
      return (
        s.userId === userId &&
        p.status === SubscriptionStatusEnum.ACTIVE &&
        p.payment === PaymentStatusEnum.PAID &&
        (!p.endDate || p.endDate > now)
      );
    });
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
  findByIdentifier(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  findByEmailOrPhone(): Promise<UserEntity | null> {
    return Promise.resolve(null);
  }
  existsByUsername() {
    return Promise.resolve(false);
  }
  existsByEmail() {
    return Promise.resolve(false);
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
  activated: string[] = [];
  canceled: string[] = [];

  grantForSubscription(input: {
    userId: string;
    subscriptionId: string;
    credits: number;
    createdAt: Date;
  }) {
    this.granted.push(input);
    return Promise.resolve();
  }
  activateForSubscription(subscriptionId: string) {
    this.activated.push(subscriptionId);
    return Promise.resolve();
  }
  cancelForSubscription(subscriptionId: string) {
    this.canceled.push(subscriptionId);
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

  it('solicita plan, rechaza PLAN_FREE manual, activa créditos al aprobar y resuelve capacidades', async () => {
    const plans = new InMemoryPlans([free, weekly, monthly]);
    const subs = new InMemorySubscriptions();
    const users = new SpyUsers();
    const notifs = new SpyNotifications();
    const granter = new SpyCreditsGranter();
    const createNotifs = new CreateNotificationsUseCase(notifs);
    const requestUseCase = new RequestPlanSubscriptionUseCase(
      plans,
      subs,
      users,
      granter,
      createNotifs,
    );
    const markPaidUseCase = new MarkPlanPaidUseCase(
      subs,
      plans,
      users,
      createNotifs,
      granter,
    );
    const capabilitiesUseCase = new GetUserCapabilitiesUseCase(subs, plans);

    // Sin suscripción paga → Plan Gratuito (solo texto)
    const initialCaps = await capabilitiesUseCase.execute('u1');
    expect(initialCaps.planName).toBe('PLAN_FREE');
    expect(initialCaps.canUseVoice).toBe(false);
    expect(initialCaps.canUseImages).toBe(false);

    // Solicitar PLAN_FREE manualmente → rechazado
    await expect(
      requestUseCase.execute({
        userId: 'u1',
        planId: 'p-free',
        annual: false,
        actor,
      }),
    ).rejects.toBeInstanceOf(PlanNotAvailableError);

    // Solicitar Plan Semanal → pendiente hasta aprobación
    const first = await requestUseCase.execute({
      userId: 'u1',
      planId: 'p-week',
      annual: true,
      actor,
    });
    expect(first.orderCode).toBe('000001');
    expect(subs.items.get('s1')?.toProps().amount).toBe(25);
    expect(granter.granted).toHaveLength(1);

    // Mientras no esté pagado sigue en Plan Gratuito
    expect((await capabilitiesUseCase.execute('u1')).planName).toBe(
      'PLAN_FREE',
    );

    // Al aprobar pago → activa suscripción y créditos, habilita voz (sin imágenes)
    await markPaidUseCase.execute({
      subscriptionId: 's1',
      actorId: 'admin',
      actor,
    });
    expect(granter.activated).toContain('s1');
    const weeklyCaps = await capabilitiesUseCase.execute('u1');
    expect(weeklyCaps.planName).toBe('PLAN_WEEKLY');
    expect(weeklyCaps.canUseVoice).toBe(true);
    expect(weeklyCaps.canUseImages).toBe(false);

    // Mismo nivel ya activo → error
    await expect(
      requestUseCase.execute({
        userId: 'u1',
        planId: 'p-week',
        annual: false,
        actor,
      }),
    ).rejects.toBeInstanceOf(PlanNotAvailableError);

    // Upgrade a Mensual → al aprobar pausa s1, activa s2 y habilita imágenes
    await requestUseCase.execute({
      userId: 'u1',
      planId: 'p-month',
      annual: false,
      actor,
    });
    await markPaidUseCase.execute({
      subscriptionId: 's2',
      actorId: 'admin',
      actor,
    });
    expect(subs.items.get('s1')?.status).toBe(SubscriptionStatusEnum.PAUSED);
    expect(subs.items.get('s2')?.status).toBe(SubscriptionStatusEnum.ACTIVE);
    const monthlyCaps = await capabilitiesUseCase.execute('u1');
    expect(monthlyCaps.planName).toBe('PLAN_MONTHLY');
    expect(monthlyCaps.canUseVoice).toBe(true);
    expect(monthlyCaps.canUseImages).toBe(true);
  });

  it('marca pago, cancela (incluyendo créditos) y expira suscripciones pasando al plan gratis', async () => {
    const plans = new InMemoryPlans([free, weekly]);
    const subs = new InMemorySubscriptions();
    const users = new SpyUsers();
    const notifs = new SpyNotifications();
    const granter = new SpyCreditsGranter();
    const createNotifs = new CreateNotificationsUseCase(notifs);

    await subs.create({
      userId: 'u1',
      planId: 'p-week',
      status: SubscriptionStatusEnum.ACTIVE,
      payment: PaymentStatusEnum.REQUESTED,
      coin: CoinTypesEnum.PEN,
      startDate: new Date(),
      endDate: new Date(Date.now() + 86400000),
      amount: 30,
      annual: false,
      orderCode: '000001',
      createdBy: actor,
    });

    await new MarkPlanPaidUseCase(
      subs,
      plans,
      users,
      createNotifs,
      granter,
    ).execute({
      subscriptionId: 's1',
      actorId: 'admin',
      actor,
      file: 'voucher.png',
    });
    expect(subs.items.get('s1')?.toProps().payment).toBe(
      PaymentStatusEnum.PAID,
    );
    expect(granter.activated).toContain('s1');
    expect(users.assigned[0]).toEqual({
      userId: 'u1',
      input: { subscriptionId: 's1', planId: 'p-week' },
    });

    await new CancelPlanSubscriptionUseCase(
      subs,
      plans,
      createNotifs,
      granter,
    ).execute('s1', 'admin', actor);
    expect(subs.items.get('s1')?.toProps().payment).toBe(
      PaymentStatusEnum.CANCELED,
    );
    expect(granter.canceled).toContain('s1');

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
