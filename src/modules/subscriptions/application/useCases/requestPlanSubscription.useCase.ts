import { Inject, Injectable } from '@nestjs/common';

import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { PlanNotAvailableError } from '@/modules/plans/domain/errors/planNotAvailable.error';
import { getUserPlanLevel } from '@/modules/plans/domain/planLevels';
import {
  PLANS_REPOSITORY,
  PlansRepositoryPort,
} from '@/modules/plans/domain/ports/plansRepository.port';
import { calculateEndDate } from '@/modules/subscriptions/domain/calculateEndDate';
import { SubscriptionActor } from '@/modules/subscriptions/domain/entities/subscription.entity';
import {
  SUBSCRIPTION_CREDITS_GRANTER,
  SubscriptionCreditsGranterPort,
} from '@/modules/subscriptions/domain/ports/subscriptionCreditsGranter.port';
import {
  SUBSCRIPTIONS_REPOSITORY,
  SubscriptionsRepositoryPort,
} from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';
import { SubscriptionStatusEnum } from '@/Shared/Infrastructure/Common/Enum/SubscriptionStatus.enum';

export interface RequestPlanSubscriptionInput {
  userId: string;
  planId: string;
  annual: boolean;
  actor: SubscriptionActor;
}

@Injectable()
export class RequestPlanSubscriptionUseCase {
  constructor(
    @Inject(PLANS_REPOSITORY)
    private readonly plans: PlansRepositoryPort,
    @Inject(SUBSCRIPTIONS_REPOSITORY)
    private readonly subscriptions: SubscriptionsRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(SUBSCRIPTION_CREDITS_GRANTER)
    private readonly creditsGranter: SubscriptionCreditsGranterPort,
    private readonly createNotifications: CreateNotificationsUseCase,
  ) {}

  async execute(
    input: RequestPlanSubscriptionInput,
  ): Promise<{ orderCode: string }> {
    const now = new Date();

    const plan = await this.plans.findActiveById(input.planId);
    if (!plan) throw new PlanNotAvailableError();

    // El Plan Gratuito viene incluido automáticamente al registrarse.
    if (String(plan.name) === String(PlanSubscriptionEnum.PLAN_FREE)) {
      throw new PlanNotAvailableError();
    }

    const price = plan.calculatePrice(input.annual);
    const endDate = calculateEndDate(plan, now);

    const activeSub = this.subscriptions.findActivePaidByUser
      ? await this.subscriptions.findActivePaidByUser(input.userId)
      : await this.subscriptions.findActiveByUser(input.userId);

    let status = SubscriptionStatusEnum.IN_COMING;

    if (activeSub) {
      const activePlan = activeSub.planId
        ? await this.plans.findActiveById(activeSub.planId)
        : null;
      const currentLevel = getUserPlanLevel(activePlan?.name);
      const newLevel = getUserPlanLevel(plan.name);

      if (newLevel === currentLevel) {
        throw new PlanNotAvailableError();
      }
      status = SubscriptionStatusEnum.IN_COMING;
    }

    const orderCode = await this.subscriptions.generateOrderCode();
    const subscription = await this.subscriptions.create({
      userId: input.userId,
      planId: plan.id,
      status,
      payment: PaymentStatusEnum.REQUESTED,
      coin: CoinTypesEnum.PEN,
      startDate: now,
      endDate,
      amount: price,
      annual: input.annual,
      orderCode,
      createdBy: input.actor,
    });

    if (plan.credits > 0 && subscription.id) {
      await this.creditsGranter.grantForSubscription({
        userId: input.userId,
        subscriptionId: subscription.id,
        credits: plan.credits,
        createdAt: now,
      });

      await this.createNotifications.execute([
        {
          type: NotificationTypesEnum.SUBSCRIPTION_PURCHASE_REQUESTED,
          userId: input.userId,
          message: `Tu solicitud de suscripción (${plan.credits} créditos) fue registrada y está pendiente de confirmación.`,
          createdBy: {
            names: input.actor.names,
            lastNames: input.actor.lastNames,
            picture: input.actor.picture ?? '',
          },
        },
      ]);
    }

    return { orderCode };
  }
}
