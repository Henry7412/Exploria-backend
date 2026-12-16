import { Inject, Injectable } from '@nestjs/common';

import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import {
  SUBSCRIPTIONS_REPOSITORY,
  SubscriptionsRepositoryPort,
} from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';

@Injectable()
export class NotifyExpiringSubscriptionsUseCase {
  constructor(
    @Inject(SUBSCRIPTIONS_REPOSITORY)
    private readonly subscriptions: SubscriptionsRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    private readonly createNotifications: CreateNotificationsUseCase,
  ) {}

  async execute(daysAhead = 3): Promise<number> {
    const expiring = await this.subscriptions.findExpiringInDays(daysAhead);
    const userSubs = expiring.filter((sub) => Boolean(sub.userId));
    let notified = 0;

    for (const sub of userSubs) {
      if (!sub.userId) continue;

      const user = await this.users.findActiveById(sub.userId);
      if (!user) continue;

      const contactLink = user.phoneNumber
        ? `https://wa.me/${user.phoneNumber}?text=Tu%20suscripción%20vence%20pronto`
        : null;

      const message = contactLink
        ? `Tu suscripción está por vencer. ${contactLink}`
        : 'Tu suscripción está por vencer.';

      await this.createNotifications.execute([
        {
          type: NotificationTypesEnum.SUBSCRIPTION_EXPIRING,
          userId: user.id,
          message,
        },
      ]);
      notified++;
    }

    return notified;
  }
}
