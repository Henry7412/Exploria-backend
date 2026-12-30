import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';
import { SubscriptionStatusEnum } from '@/Shared/Infrastructure/Common/Enum/SubscriptionStatus.enum';

export interface SubscriptionActor {
  names: string;
  lastNames: string;
  picture: string | null;
}

export interface SubscriptionProps {
  id?: string;
  userId?: string | null;
  status: SubscriptionStatusEnum;
  planId?: string | null;
  payment: PaymentStatusEnum | null;
  coin: CoinTypesEnum;
  startDate: Date;
  endDate: Date | null;
  amount: number;
  file?: string;
  orderCode?: string;
  annual: boolean;
  createdBy?: SubscriptionActor;
  updatedBy?: SubscriptionActor;
  createdAt: Date;
  updatedAt: Date | null;
}

export interface CreateSubscriptionInput {
  userId: string;
  planId: string;
  status: SubscriptionStatusEnum;
  payment: PaymentStatusEnum;
  coin: CoinTypesEnum;
  startDate: Date;
  endDate: Date | null;
  amount: number;
  annual: boolean;
  orderCode: string;
  createdBy: SubscriptionActor;
}

export class SubscriptionEntity {
  private constructor(private readonly props: SubscriptionProps) {}

  static restore(props: SubscriptionProps): SubscriptionEntity {
    return new SubscriptionEntity({ ...props });
  }

  get id(): string | undefined {
    return this.props.id;
  }
  get userId(): string | null | undefined {
    return this.props.userId;
  }
  get planId(): string | null | undefined {
    return this.props.planId;
  }
  get status(): SubscriptionStatusEnum {
    return this.props.status;
  }
  get orderCode(): string | undefined {
    return this.props.orderCode;
  }

  toProps(): SubscriptionProps {
    return { ...this.props };
  }
}
