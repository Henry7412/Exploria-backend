import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { NOTIFICATIONS_REPOSITORY } from '@/modules/notifications/domain/ports/notificationsRepository.port';
import { MongoNotificationsRepository } from '@/modules/notifications/infrastructure/persistence/mongoNotifications.repository';
import { NotificationsSchema } from '@/modules/notifications/infrastructure/persistence/notifications.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Notifications', schema: NotificationsSchema },
    ]),
  ],
  providers: [
    CreateNotificationsUseCase,
    {
      provide: NOTIFICATIONS_REPOSITORY,
      useClass: MongoNotificationsRepository,
    },
  ],
  exports: [NOTIFICATIONS_REPOSITORY, CreateNotificationsUseCase],
})
export class NotificationsModule {}
