import { NotificationEntity } from '@/modules/notifications/domain/entities/notification.entity';

export const NOTIFICATIONS_REPOSITORY = Symbol('NOTIFICATIONS_REPOSITORY');

export interface NotificationsRepositoryPort {
  saveMany(notifications: NotificationEntity[]): Promise<void>;
}
