import { Types } from 'mongoose';

import { SubscriptionEntity } from '@/modules/subscriptions/domain/entities/subscription.entity';
import { SubscriptionsDocument } from '@/modules/subscriptions/infrastructure/persistence/subscriptions.schema';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';

export type SubscriptionLean = SubscriptionsDocument & { _id: Types.ObjectId };

export const toSubscriptionEntity = (
  doc: SubscriptionLean,
): SubscriptionEntity =>
  SubscriptionEntity.restore({
    id: doc._id.toString(),
    userId: doc.userId ? doc.userId.toString() : null,
    status: doc.status,
    planId: doc.plan ? doc.plan.toString() : null,
    payment: doc.payment ?? null,
    coin: doc.coin ?? CoinTypesEnum.PEN,
    startDate: doc.startDate,
    endDate: doc.endDate ?? null,
    amount: doc.amount ?? 0,
    file: doc.file,
    orderCode: doc.orderCode,
    annual: doc.annual ?? false,
    createdBy: doc.createdBy,
    updatedBy: doc.updatedBy,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt ?? null,
  });
