import { Inject, Injectable } from '@nestjs/common';

import {
  CreateNotificationInput,
  NotificationEntity,
} from '@/modules/notifications/domain/entities/notification.entity';
import {
  NOTIFICATIONS_REPOSITORY,
  NotificationsRepositoryPort,
} from '@/modules/notifications/domain/ports/notificationsRepository.port';

@Injectable()
export class CreateNotificationsUseCase {
  constructor(
    @Inject(NOTIFICATIONS_REPOSITORY)
    private readonly notifications: NotificationsRepositoryPort,
  ) {}

  async execute(inputs: CreateNotificationInput[]): Promise<void> {
    if (inputs.length === 0) return;

    const entities = inputs.map((input) => NotificationEntity.create(input));
    await this.notifications.saveMany(entities);
  }
}
