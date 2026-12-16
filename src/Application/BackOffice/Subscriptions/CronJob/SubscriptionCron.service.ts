import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { PlanRepository } from '@/Application/BackOffice/Plan/Infrastructure/Repositories/Plan.repository';
import { SubscriptionsRepository } from '@/Application/BackOffice/Subscriptions/Infrastructure/Repositories/Subscriptions.repository';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';

@Injectable()
export class SubscriptionCronService {
  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
    private readonly createNotifications: CreateNotificationsUseCase,
    @Inject(USERS_REPOSITORY)
    private readonly userRepository: UsersRepositoryPort,
    private readonly planRepository: PlanRepository,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async handleExpiredSubscriptions() {
    const now = new Date();

    const expiredSubs = await this.subscriptionsRepository.findExpired(now);

    const userExpiredSubs = expiredSubs.filter((sub) => !!sub.userId);
    if (userExpiredSubs.length === 0) return;

    const freeUserPlan = await this.planRepository.findOne({
      name: 'PLAN_FREE',
      client: 'USER',
    });

    for (const sub of userExpiredSubs) {
      await this.subscriptionsRepository.update(sub._id, {
        status: 'EXPIRED',
        plan: freeUserPlan._id,
      });

      await this.userRepository.assignPlan(String(sub.userId), {
        planId: String(freeUserPlan._id),
      });
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async handleSubscriptionDueToExpire() {
    const expiringSubs =
      await this.subscriptionsRepository.findExpiringSubscriptions();

    const userExpiringSubs = expiringSubs.filter((sub) => !!sub.userId);
    if (userExpiringSubs.length === 0) return;

    for (const sub of userExpiringSubs) {
      const user = await this.userRepository.findActiveById(String(sub.userId));
      if (!user) continue;

      const contactLink = user.phoneNumber
        ? `https://wa.me/${user.phoneNumber}?text=Tu%20suscripción%20vence%20pronto`
        : null;

      const notificationText = contactLink
        ? `Tu suscripción está por vencer. ${contactLink}`
        : `Tu suscripción está por vencer.`;

      await this.createNotifications.execute([
        {
          type: NotificationTypesEnum.SUBSCRIPTION_EXPIRING,
          userId: user.id,
          message: notificationText,
        },
      ]);
    }
  }
}
