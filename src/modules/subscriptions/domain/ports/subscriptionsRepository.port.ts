import {
  CreateSubscriptionInput,
  SubscriptionActor,
  SubscriptionEntity,
} from '@/modules/subscriptions/domain/entities/subscription.entity';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';
import { SubscriptionStatusEnum } from '@/Shared/Infrastructure/Common/Enum/SubscriptionStatus.enum';

export const SUBSCRIPTIONS_REPOSITORY = Symbol('SUBSCRIPTIONS_REPOSITORY');

export interface UserPlanRowView {
  user: {
    _id: string;
    names: string;
    lastNames: string;
    picture: string | null;
  };
  plan: string | null;
  subscription: {
    subscriptionId: string;
    status: SubscriptionStatusEnum;
    startDate: Date;
    endDate: Date | null;
    amount: number;
    orderCode: string | null;
    payment: PaymentStatusEnum | null;
  };
}

export interface PagedUserPlans {
  data: UserPlanRowView[];
  total: number;
}

export interface SubscriptionsRepositoryPort {
  findById(id: string): Promise<SubscriptionEntity | null>;
  findActiveByUser(userId: string): Promise<SubscriptionEntity | null>;
  findActivePaidByUser?(userId: string): Promise<SubscriptionEntity | null>;
  findExpired(now: Date): Promise<SubscriptionEntity[]>;
  findExpiringInDays(daysAhead: number): Promise<SubscriptionEntity[]>;
  generateOrderCode(): Promise<string>;
  create(input: CreateSubscriptionInput): Promise<SubscriptionEntity>;
  updateStatus(
    id: string,
    status: SubscriptionStatusEnum,
    planId?: string,
  ): Promise<void>;
  markPayment(
    id: string,
    payment: PaymentStatusEnum,
    actor: SubscriptionActor,
    file?: string,
  ): Promise<SubscriptionEntity | null>;
  listPaginatedUserPlans(
    page: number,
    pageSize: number,
  ): Promise<PagedUserPlans>;
}
