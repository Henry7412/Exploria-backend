import { Inject, Injectable, Optional } from '@nestjs/common';

import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { PlanNotAvailableError } from '@/modules/plans/domain/errors/planNotAvailable.error';
import {
  PLANS_REPOSITORY,
  PlansRepositoryPort,
} from '@/modules/plans/domain/ports/plansRepository.port';
import { SubscriptionActor } from '@/modules/subscriptions/domain/entities/subscription.entity';
import { SubscriptionNotFoundError } from '@/modules/subscriptions/domain/errors/subscriptionNotFound.error';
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
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';
import { SubscriptionStatusEnum } from '@/Shared/Infrastructure/Common/Enum/SubscriptionStatus.enum';

export interface MarkPlanPaidInput {
  subscriptionId: string;
  actorId: string;
  actor: SubscriptionActor;
  file?: string;
}

@Injectable()
export class MarkPlanPaidUseCase {
  constructor(
    @Inject(SUBSCRIPTIONS_REPOSITORY)
    private readonly subscriptions: SubscriptionsRepositoryPort,
    @Inject(PLANS_REPOSITORY)
    private readonly plans: PlansRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    private readonly createNotifications: CreateNotificationsUseCase,
    @Optional()
    @Inject(SUBSCRIPTION_CREDITS_GRANTER)
    private readonly creditsGranter?: SubscriptionCreditsGranterPort,
  ) {}

  async execute(input: MarkPlanPaidInput): Promise<void> {
    const subscription = await this.subscriptions.markPayment(
      input.subscriptionId,
      PaymentStatusEnum.PAID,
      input.actor,
      input.file,
    );
    if (!subscription || !subscription.id) {
      throw new SubscriptionNotFoundError();
    }

    const plan = subscription.planId
      ? await this.plans.findActiveById(subscription.planId)
      : null;
    if (!plan) throw new PlanNotAvailableError();

    // Si el usuario tenía otra suscripción activa previa, la pausamos al activar esta.
    if (subscription.userId) {
      const previousActive = await this.subscriptions.findActiveByUser(
        subscription.userId,
      );
      if (previousActive?.id && previousActive.id !== subscription.id) {
        await this.subscriptions.updateStatus(
          previousActive.id,
          SubscriptionStatusEnum.PAUSED,
        );
      }
    }

    await this.subscriptions.updateStatus(
      subscription.id,
      SubscriptionStatusEnum.ACTIVE,
    );

    // Activamos los créditos vinculados a la suscripción para uso inmediato.
    await this.creditsGranter?.activateForSubscription?.(subscription.id);

    if (subscription.userId) {
      await this.users.assignPlan(subscription.userId, {
        subscriptionId: subscription.id,
        planId: plan.id,
      });
    }

    await this.createNotifications.execute([
      {
        type: NotificationTypesEnum.CONFIRMED_SUBSCRIPTION_PURCHASE,
        userId: subscription.userId ?? input.actorId,
        message: `Tu suscripción fue aprobada y se acreditaron ${plan.credits} créditos en tu cuenta.`,
        createdBy: {
          names: input.actor.names,
          lastNames: input.actor.lastNames,
          picture: input.actor.picture ?? '',
        },
      },
    ]);
  }
}
