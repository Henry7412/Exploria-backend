import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  CreateSubscriptionInput,
  SubscriptionActor,
  SubscriptionEntity,
} from '@/modules/subscriptions/domain/entities/subscription.entity';
import {
  PagedUserPlans,
  SubscriptionsRepositoryPort,
  UserPlanRowView,
} from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import {
  SubscriptionLean,
  toSubscriptionEntity,
} from '@/modules/subscriptions/infrastructure/persistence/subscription.mapper';
import { SubscriptionsDocument } from '@/modules/subscriptions/infrastructure/persistence/subscriptions.schema';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';
import { SubscriptionStatusEnum } from '@/Shared/Infrastructure/Common/Enum/SubscriptionStatus.enum';

@Injectable()
export class MongoSubscriptionsRepository implements SubscriptionsRepositoryPort {
  constructor(
    @InjectModel('Subscriptions')
    private readonly model: Model<SubscriptionsDocument>,
  ) {}

  async findById(id: string): Promise<SubscriptionEntity | null> {
    if (!Types.ObjectId.isValid(id)) return null;

    const doc = await this.model.findById(id).lean<SubscriptionLean>().exec();
    return doc ? toSubscriptionEntity(doc) : null;
  }

  async findActiveByUser(userId: string): Promise<SubscriptionEntity | null> {
    if (!Types.ObjectId.isValid(userId)) return null;

    const doc = await this.model
      .findOne({
        userId: new Types.ObjectId(userId),
        status: SubscriptionStatusEnum.ACTIVE,
      })
      .sort({ createdAt: -1 })
      .lean<SubscriptionLean>()
      .exec();

    return doc ? toSubscriptionEntity(doc) : null;
  }

  async findActivePaidByUser(
    userId: string,
  ): Promise<SubscriptionEntity | null> {
    if (!Types.ObjectId.isValid(userId)) return null;

    const now = new Date();
    const doc = await this.model
      .findOne({
        userId: new Types.ObjectId(userId),
        status: SubscriptionStatusEnum.ACTIVE,
        payment: PaymentStatusEnum.PAID,
        $or: [{ endDate: null }, { endDate: { $gt: now } }],
      })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean<SubscriptionLean>()
      .exec();

    return doc ? toSubscriptionEntity(doc) : null;
  }

  async findExpired(now: Date): Promise<SubscriptionEntity[]> {
    const docs = await this.model
      .find({
        state: 'WEEKLY',
        status: SubscriptionStatusEnum.ACTIVE,
        endDate: { $lt: now },
      })
      .lean<SubscriptionLean[]>()
      .exec();

    return docs.map(toSubscriptionEntity);
  }

  async findExpiringInDays(daysAhead: number): Promise<SubscriptionEntity[]> {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + daysAhead);
    targetDate.setHours(0, 0, 0, 0);

    const nextDay = new Date(targetDate);
    nextDay.setDate(targetDate.getDate() + 1);

    const docs = await this.model
      .find({
        endDate: { $gte: targetDate, $lt: nextDay },
        status: SubscriptionStatusEnum.ACTIVE,
      })
      .lean<SubscriptionLean[]>()
      .exec();

    return docs.map(toSubscriptionEntity);
  }

  async generateOrderCode(): Promise<string> {
    const last = await this.model
      .findOne({ orderCode: { $exists: true } }, {}, { sort: { _id: -1 } })
      .lean<SubscriptionLean>()
      .exec();

    const lastCode = last?.orderCode ? parseInt(last.orderCode, 10) || 0 : 0;
    return String(lastCode + 1).padStart(6, '0');
  }

  async create(input: CreateSubscriptionInput): Promise<SubscriptionEntity> {
    const created = await this.model.create({
      userId: new Types.ObjectId(input.userId),
      plan: new Types.ObjectId(input.planId),
      status: input.status,
      payment: input.payment,
      coin: input.coin,
      startDate: input.startDate,
      endDate: input.endDate,
      amount: input.amount,
      annual: input.annual,
      orderCode: input.orderCode,
      createdBy: input.createdBy,
      createdAt: input.startDate,
      updatedAt: null,
    });

    return toSubscriptionEntity(created.toObject() as SubscriptionLean);
  }

  async updateStatus(
    id: string,
    status: SubscriptionStatusEnum,
    planId?: string,
  ): Promise<void> {
    const update: Record<string, unknown> = {
      status,
      updatedAt: new Date(),
    };
    if (planId) {
      update.plan = new Types.ObjectId(planId);
    }

    await this.model.findOneAndUpdate({ _id: id }, update).exec();
  }

  async markPayment(
    id: string,
    payment: PaymentStatusEnum,
    actor: SubscriptionActor,
    file?: string,
  ): Promise<SubscriptionEntity | null> {
    if (!Types.ObjectId.isValid(id)) return null;

    const update: Record<string, unknown> = {
      payment,
      updatedAt: new Date(),
      updatedBy: actor,
      ...(file !== undefined && { file }),
    };

    const updated = await this.model
      .findOneAndUpdate({ _id: id }, update, { new: true })
      .lean<SubscriptionLean>()
      .exec();

    return updated ? toSubscriptionEntity(updated) : null;
  }

  async listPaginatedUserPlans(
    page: number,
    pageSize: number,
  ): Promise<PagedUserPlans> {
    const skip = (page - 1) * pageSize;
    const baseMatch = { userId: { $exists: true, $ne: null } };

    const [rows, total] = await Promise.all([
      this.model
        .aggregate<UserPlanRowView>([
          { $match: baseMatch },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: pageSize },
          {
            $lookup: {
              from: 'users',
              localField: 'userId',
              foreignField: '_id',
              as: 'user',
            },
          },
          { $unwind: { path: '$user', preserveNullAndEmptyArrays: false } },
          {
            $lookup: {
              from: 'plans',
              localField: 'plan',
              foreignField: '_id',
              as: 'plan',
            },
          },
          { $unwind: { path: '$plan', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              user: {
                _id: '$user._id',
                names: '$user.names',
                lastNames: '$user.lastNames',
                picture: '$user.picture',
              },
              plan: '$plan.name',
              subscription: {
                subscriptionId: '$_id',
                status: '$status',
                startDate: '$startDate',
                endDate: '$endDate',
                amount: '$amount',
                orderCode: '$orderCode',
                payment: '$payment',
              },
            },
          },
        ])
        .exec(),
      this.model.countDocuments(baseMatch).exec(),
    ]);

    return { data: rows, total };
  }
}
