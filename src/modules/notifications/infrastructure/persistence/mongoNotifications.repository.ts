import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { NotificationEntity } from '@/modules/notifications/domain/entities/notification.entity';
import { NotificationsRepositoryPort } from '@/modules/notifications/domain/ports/notificationsRepository.port';
import { NotificationsDocument } from '@/modules/notifications/infrastructure/persistence/notifications.schema';

@Injectable()
export class MongoNotificationsRepository implements NotificationsRepositoryPort {
  constructor(
    @InjectModel('Notifications')
    private readonly model: Model<NotificationsDocument>,
  ) {}

  async saveMany(notifications: NotificationEntity[]): Promise<void> {
    if (notifications.length === 0) return;

    const docs = notifications.map((entity) => {
      const props = entity.toProps();
      return {
        type: props.type,
        user:
          props.userId && Types.ObjectId.isValid(props.userId)
            ? new Types.ObjectId(props.userId)
            : null,
        data: { message: props.message ?? null },
        read: props.read,
        visible: props.visible,
        readAt: props.readAt ?? null,
        ...(props.createdBy && { createdBy: props.createdBy }),
        createdAt: props.createdAt,
      };
    });

    await this.model.insertMany(docs);
  }
}
