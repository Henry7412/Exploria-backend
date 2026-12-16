import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';

export interface NotificationActor {
  names: string;
  lastNames: string;
  picture: string;
}

export interface NotificationProps {
  id?: string;
  type: NotificationTypesEnum;
  userId?: string | null;
  message?: string;
  read: boolean;
  visible: boolean;
  readAt?: Date | null;
  createdBy?: NotificationActor;
  createdAt: Date;
}

export interface CreateNotificationInput {
  type: NotificationTypesEnum;
  userId?: string | null;
  message: string;
  createdBy?: NotificationActor;
}

export class NotificationEntity {
  private constructor(private readonly props: NotificationProps) {}

  static create(input: CreateNotificationInput): NotificationEntity {
    return new NotificationEntity({
      type: input.type,
      userId: input.userId ?? null,
      message: input.message,
      read: false,
      visible: true,
      readAt: null,
      createdBy: input.createdBy,
      createdAt: new Date(),
    });
  }

  get type(): NotificationTypesEnum {
    return this.props.type;
  }

  get userId(): string | null | undefined {
    return this.props.userId;
  }

  get message(): string | undefined {
    return this.props.message;
  }

  toProps(): NotificationProps {
    return { ...this.props };
  }
}
