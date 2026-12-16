import { Types } from 'mongoose';

import { PlanEntity } from '@/modules/plans/domain/entities/plan.entity';
import { PlansDocument } from '@/modules/plans/infrastructure/persistence/plan.schema';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';

export type PlanLean = PlansDocument & { _id: Types.ObjectId };

export const toPlanEntity = (doc: PlanLean): PlanEntity =>
  PlanEntity.restore({
    id: doc._id.toString(),
    name: doc.name,
    active: doc.active,
    amount: doc.amount,
    client: doc.client,
    period: doc.period,
    duration: doc.duration,
    annual: doc.annual,
    coin: doc.coin ?? CoinTypesEnum.PEN,
    discount: doc.discount ?? 0,
    credits: doc.credits ?? 0,
  });
