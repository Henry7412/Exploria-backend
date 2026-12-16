import { Injectable } from '@nestjs/common';

import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';

@Injectable()
export class SubscriptionsStrategy {
  constructor(
    private readonly createNotifications: CreateNotificationsUseCase,
  ) {}

  async notifyUserSubscription(
    authDto: AuthDto,
    creditsToAdd: any,
    type: NotificationTypesEnum,
  ) {
    await this.createNotifications.execute([
      {
        type,
        userId: authDto._id ? String(authDto._id) : null,
        message: `Se te han acreditado ${creditsToAdd} créditos en tu cuenta.`,
        createdBy: {
          names: authDto.names || '',
          lastNames: authDto.lastNames || '',
          picture: authDto.picturePath || '',
        },
      },
    ]);
  }

  readonly planLevels: Record<string, number> = {
    PLAN_FREE: 1,
    PLAN_ENTREPRENEUR: 2,
    PLAN_PREMIUM: 3,
  };

  getPlanLevel(planName: string): number {
    return this.planLevels[planName] ?? 0;
  }

  readonly userPlanLevels: Record<string, number> = {
    PLAN_FREE: 1,
    PLAN_WEEKLY: 2,
    PLAN_MONTHLY: 3,
  };

  getUserPlanLevel(planName: string): number {
    return this.userPlanLevels[planName] ?? 0;
  }
}
