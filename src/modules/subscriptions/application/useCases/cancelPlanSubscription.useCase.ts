import { Inject, Injectable, Optional } from '@nestjs/common';

import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import {
  PLANS_REPOSITORY,
  PlansRepositoryPort,
} from '@/modules/plans/domain/ports/plansRepository.port';
import { SubscriptionActor } from '@/modules/subscriptions/domain/entities/subscription.entity';
import {
  SUBSCRIPTION_CREDITS_GRANTER,
  SubscriptionCreditsGranterPort,
} from '@/modules/subscriptions/domain/ports/subscriptionCreditsGranter.port';
import {
  SUBSCRIPTIONS_REPOSITORY,
  SubscriptionsRepositoryPort,
} from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

@Injectable()
export class CancelPlanSubscriptionUseCase {
  constructor(
    @Inject(SUBSCRIPTIONS_REPOSITORY)
    private readonly subscriptions: SubscriptionsRepositoryPort,
    @Inject(PLANS_REPOSITORY)
    private readonly plans: PlansRepositoryPort,
    private readonly createNotifications: CreateNotificationsUseCase,
    @Optional()
    @Inject(SUBSCRIPTION_CREDITS_GRANTER)
    private readonly creditsGranter?: SubscriptionCreditsGranterPort,
  ) {}

  async execute(
    subscriptionId: string,
    actorId: string,
    actor: SubscriptionActor,
  ): Promise<void> {
    const subscription = await this.subscriptions.findById(subscriptionId);
    if (!subscription) return;

    const plan = subscription.planId
      ? await this.plans.findActiveById(subscription.planId)
      : null;

    await this.subscriptions.markPayment(
      subscriptionId,
      PaymentStatusEnum.CANCELED,
      actor,
    );

    await this.creditsGranter?.cancelForSubscription?.(subscriptionId);

    await this.createNotifications.execute([
      {
        type: NotificationTypesEnum.SUBSCRIPTION_PURCHASE_CANCELLED,
        userId: subscription.userId ?? actorId,
        message: `Tu solicitud de suscripción (${plan?.credits ?? 0} créditos) fue cancelada.`,
        createdBy: {
          names: actor.names,
          lastNames: actor.lastNames,
          picture: actor.picture ?? '',
        },
      },
    ]);
  }
}
