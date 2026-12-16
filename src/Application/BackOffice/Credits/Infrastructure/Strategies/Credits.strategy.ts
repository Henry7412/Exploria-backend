import { Injectable } from '@nestjs/common';

import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';

@Injectable()
export class CreditsStrategy {
  constructor(
    private readonly createNotifications: CreateNotificationsUseCase,
  ) {}

  async notifyUserCredit(
    user: any,
    credits: number,
    type: NotificationTypesEnum,
  ) {
    await this.createNotifications.execute([
      {
        type,
        userId: user._id ? String(user._id) : null,
        message: `Se te han acreditado ${credits} créditos en tu cuenta.`,
        createdBy: {
          names: user.names || '',
          lastNames: user.lastNames || '',
          picture: user.picture || '',
        },
      },
    ]);
  }
}
