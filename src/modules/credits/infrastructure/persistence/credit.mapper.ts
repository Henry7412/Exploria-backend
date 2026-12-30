import { Types } from 'mongoose';

import { CreditEntity } from '@/modules/credits/domain/entities/credit.entity';
import { CreditsDocument } from '@/modules/credits/infrastructure/persistence/credits.schema';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';

export type CreditLean = CreditsDocument & { _id: Types.ObjectId };

export const toCreditEntity = (doc: CreditLean): CreditEntity =>
  CreditEntity.restore({
    id: doc._id.toString(),
    userId: doc.userId ? doc.userId.toString() : null,
    subscriptionId: doc.subscriptionId ? doc.subscriptionId.toString() : null,
    packageId: doc.packageId ? doc.packageId.toString() : null,
    quantity: doc.quantity,
    provide: doc.provide,
    status: doc.status,
    amount: doc.amount ?? 0,
    file: doc.file,
    payment: doc.payment ?? null,
    coin: doc.coin ?? CoinTypesEnum.PEN,
    orderCode: doc.orderCode,
    active: doc.active,
    createdAt: doc.createdAt,
  });
