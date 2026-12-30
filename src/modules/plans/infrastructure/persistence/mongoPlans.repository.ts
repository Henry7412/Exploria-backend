import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { PlanEntity } from '@/modules/plans/domain/entities/plan.entity';
import { PlansRepositoryPort } from '@/modules/plans/domain/ports/plansRepository.port';
import {
  PlanLean,
  toPlanEntity,
} from '@/modules/plans/infrastructure/persistence/plan.mapper';
import { PlansDocument } from '@/modules/plans/infrastructure/persistence/plan.schema';
import { ClientEnum } from '@/Shared/Infrastructure/Common/Enum/Client.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';

@Injectable()
export class MongoPlansRepository implements PlansRepositoryPort {
  constructor(
    @InjectModel('Plans') private readonly model: Model<PlansDocument>,
  ) {}

  async findActiveById(id: string): Promise<PlanEntity | null> {
    if (!Types.ObjectId.isValid(id)) return null;

    const doc = await this.model
      .findOne({ _id: id, active: true })
      .lean<PlanLean>()
      .exec();

    return doc ? toPlanEntity(doc) : null;
  }

  async findActiveByClient(client: ClientEnum): Promise<PlanEntity[]> {
    const docs = await this.model
      .find({ active: true, client })
      .lean<PlanLean[]>()
      .exec();

    return docs.map(toPlanEntity);
  }

  async findActiveByNameAndClient(
    name: PlanSubscriptionEnum | string,
    client: ClientEnum | string,
  ): Promise<PlanEntity | null> {
    const doc = await this.model
      .findOne({ name, client, active: true })
      .lean<PlanLean>()
      .exec();

    return doc ? toPlanEntity(doc) : null;
  }
}
