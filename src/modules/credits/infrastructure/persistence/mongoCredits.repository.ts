import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  ConsumeCreditActor,
  CreateCreditInput,
  CreditEntity,
  CreditSaleLogInput,
} from '@/modules/credits/domain/entities/credit.entity';
import {
  CreditDetailView,
  CreditListRowView,
  CreditsRepositoryPort,
  UserCreditsBalance,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import {
  CreditLean,
  toCreditEntity,
} from '@/modules/credits/infrastructure/persistence/credit.mapper';
import { CreditsDocument } from '@/modules/credits/infrastructure/persistence/credits.schema';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { CreditProvideEnum } from '@/Shared/Infrastructure/Common/Enum/CreditProvide.enum';
import { CreditStatusEnum } from '@/Shared/Infrastructure/Common/Enum/CreditStatus.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

interface PopulatedCreditDetail {
  _id: Types.ObjectId;
  quantity: number;
  provide: CreditProvideEnum;
  status: CreditStatusEnum;
  coin: CoinTypesEnum;
  amount: number;
  file?: string;
  payment: PaymentStatusEnum | null;
  userId?: { _id: Types.ObjectId; names: string; lastNames: string } | null;
  packageId?: { _id: Types.ObjectId; name: string } | null;
}

@Injectable()
export class MongoCreditsRepository implements CreditsRepositoryPort {
  constructor(
    @InjectModel('Credits')
    private readonly model: Model<CreditsDocument>,
  ) {}

  async generateOrderCode(): Promise<string> {
    const last = await this.model
      .findOne({ orderCode: { $exists: true } }, {}, { sort: { _id: -1 } })
      .lean<CreditLean>()
      .exec();

    const lastCode = last?.orderCode ? parseInt(last.orderCode, 10) || 0 : 0;
    return String(lastCode + 1).padStart(6, '0');
  }

  async create(input: CreateCreditInput): Promise<CreditEntity> {
    const created = await this.model.create({
      userId: new Types.ObjectId(input.userId),
      ...(input.subscriptionId && {
        subscriptionId: new Types.ObjectId(input.subscriptionId),
      }),
      ...(input.packageId && {
        packageId: new Types.ObjectId(input.packageId),
      }),
      quantity: input.quantity,
      provide: input.provide,
      status: input.status,
      active: input.active,
      amount: input.amount,
      ...(input.payment && { payment: input.payment }),
      ...(input.orderCode && { orderCode: input.orderCode }),
      createdAt: input.createdAt,
    });

    return toCreditEntity(created.toObject() as CreditLean);
  }

  async appendSaleLog(
    creditId: string,
    log: CreditSaleLogInput,
  ): Promise<void> {
    await this.model
      .findOneAndUpdate(
        { _id: creditId },
        { $push: { logs: log } },
        { new: true },
      )
      .exec();
  }

  async markPayment(
    creditId: string,
    payment: PaymentStatusEnum,
    active: boolean,
    file?: string,
  ): Promise<CreditEntity | null> {
    if (!Types.ObjectId.isValid(creditId)) return null;

    const updated = await this.model
      .findOneAndUpdate(
        { _id: creditId },
        {
          payment,
          active,
          ...(file !== undefined && { file }),
          updatedAt: new Date(),
        },
        { new: true },
      )
      .lean<CreditLean>()
      .exec();

    return updated ? toCreditEntity(updated) : null;
  }

  async findDetailById(creditId: string): Promise<CreditDetailView | null> {
    if (!Types.ObjectId.isValid(creditId)) return null;

    const doc = await this.model
      .findOne({ _id: creditId })
      .select(
        '_id quantity provide status coin amount file payment userId packageId',
      )
      .populate('userId', '_id names lastNames')
      .populate('packageId', '_id name')
      .lean<PopulatedCreditDetail>()
      .exec();

    if (!doc) return null;

    return {
      credit: {
        _id: doc._id.toString(),
        quantity: doc.quantity,
        provide: doc.provide,
        status: doc.status,
        coin: doc.coin,
        amount: doc.amount,
        file: doc.file,
        payment: doc.payment,
      },
      user: doc.userId
        ? {
            _id: doc.userId._id.toString(),
            names: doc.userId.names,
            lastNames: doc.userId.lastNames,
          }
        : null,
      package: doc.packageId
        ? {
            _id: doc.packageId._id.toString(),
            name: doc.packageId.name,
          }
        : null,
    };
  }

  async listPaginatedWithOrderCode(
    page: number,
    pageSize: number,
  ): Promise<{ items: CreditListRowView[]; total: number }> {
    const skip = (page - 1) * pageSize;
    const baseMatch = {
      orderCode: { $exists: true, $ne: null },
    };

    const [items, total] = await Promise.all([
      this.model
        .aggregate<CreditListRowView>([
          { $match: baseMatch },
          {
            $addFields: {
              latestSaleLogDate: {
                $max: {
                  $map: {
                    input: {
                      $filter: {
                        input: '$logs',
                        as: 'log',
                        cond: { $eq: ['$$log.provide', 'SALE'] },
                      },
                    },
                    as: 'log',
                    in: '$$log.createdAt',
                  },
                },
              },
            },
          },
          {
            $lookup: {
              from: 'users',
              localField: 'userId',
              foreignField: '_id',
              as: 'user',
            },
          },
          { $unwind: '$user' },
          {
            $lookup: {
              from: 'packages',
              localField: 'packageId',
              foreignField: '_id',
              as: 'package',
            },
          },
          { $unwind: { path: '$package', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              user: {
                _id: '$user._id',
                names: '$user.names',
                lastNames: '$user.lastNames',
              },
              credit: {
                creditId: '$_id',
                quantity: '$quantity',
                createdAt: '$createdAt',
                updatedAt: {
                  $cond: [
                    { $eq: ['$payment', 'PAID'] },
                    '$latestSaleLogDate',
                    null,
                  ],
                },
                payment: '$payment',
                orderCode: '$orderCode',
              },
              package: {
                name: '$package.name',
              },
            },
          },
          { $sort: { 'credit.createdAt': -1 } },
          { $skip: skip },
          { $limit: pageSize },
        ])
        .exec(),
      this.model.countDocuments(baseMatch).exec(),
    ]);

    return { items, total };
  }

  async getUserBalance(userId: string): Promise<UserCreditsBalance> {
    if (!Types.ObjectId.isValid(userId)) {
      return { availableCredits: 0, pendingCredits: 0 };
    }

    const userObjectId = new Types.ObjectId(userId);
    const [availableAgg, pendingAgg] = await Promise.all([
      this.model
        .aggregate<{ total: number }>([
          {
            $match: {
              active: true,
              quantity: { $gt: 0 },
              userId: userObjectId,
              $or: [
                { payment: PaymentStatusEnum.PAID },
                { payment: { $exists: false } },
                { payment: null },
              ],
            },
          },
          { $group: { _id: null, total: { $sum: '$quantity' } } },
        ])
        .exec(),
      this.model
        .aggregate<{ total: number }>([
          {
            $match: {
              quantity: { $gt: 0 },
              userId: userObjectId,
              payment: PaymentStatusEnum.REQUESTED,
            },
          },
          { $group: { _id: null, total: { $sum: '$quantity' } } },
        ])
        .exec(),
    ]);

    return {
      availableCredits: availableAgg[0]?.total ?? 0,
      pendingCredits: pendingAgg[0]?.total ?? 0,
    };
  }

  async hasAvailableCredits(
    userId: string,
    quantity: number,
  ): Promise<boolean> {
    if (!Types.ObjectId.isValid(userId)) return false;
    const { availableCredits } = await this.getUserBalance(userId);
    return availableCredits >= quantity;
  }

  async consumeCreditDynamic(
    actor: ConsumeCreditActor,
    quantity = 1,
  ): Promise<CreditEntity> {
    if (!actor._id) {
      throw new BadRequestException('User id is required to consume credits');
    }

    const userObjectId = new Types.ObjectId(actor._id.toString());
    const baseValidFilter = {
      active: true,
      userId: userObjectId,
      $or: [
        { payment: PaymentStatusEnum.PAID },
        { payment: { $exists: false } },
        { payment: null },
      ],
    };

    const buildLogEntry = (deducted: number) => ({
      status: CreditStatusEnum.CONSUMED,
      provide: CreditProvideEnum.CONSUME,
      quantity: -deducted,
      createdAt: new Date(),
      createdBy: {
        names: actor.names ?? '',
        lastNames: actor.lastNames ?? '',
        picture: actor.picturePath ?? '',
        userId: userObjectId,
      },
    });

    // Camino rápido atómico: un solo bloque cubre todo el monto (orden FIFO).
    const singleUpdated = await this.model
      .findOneAndUpdate(
        { ...baseValidFilter, quantity: { $gte: quantity } },
        {
          $inc: { quantity: -quantity },
          $set: {
            status: CreditStatusEnum.CONSUMED,
            provide: CreditProvideEnum.CONSUME,
          },
          $push: { logs: buildLogEntry(quantity) },
        },
        { new: true, sort: { createdAt: 1 } },
      )
      .lean<CreditLean>()
      .exec();

    if (singleUpdated) {
      return toCreditEntity(singleUpdated);
    }

    // Camino multi-bloque FIFO: verifica que la suma total alcance y descuenta en cascada.
    const { availableCredits } = await this.getUserBalance(
      userObjectId.toString(),
    );
    if (availableCredits < quantity) {
      throw new BadRequestException('Insufficient credits');
    }

    const buckets = await this.model
      .find({ ...baseValidFilter, quantity: { $gt: 0 } })
      .sort({ createdAt: 1 })
      .lean<CreditLean[]>()
      .exec();

    let remaining = quantity;
    let lastUpdated: CreditLean | null = null;

    for (const bucket of buckets) {
      if (remaining <= 0) break;
      const toDeduct = Math.min(bucket.quantity, remaining);
      if (toDeduct <= 0) continue;

      const updated = await this.model
        .findOneAndUpdate(
          { _id: bucket._id, quantity: { $gte: toDeduct } },
          {
            $inc: { quantity: -toDeduct },
            $set: {
              status: CreditStatusEnum.CONSUMED,
              provide: CreditProvideEnum.CONSUME,
            },
            $push: { logs: buildLogEntry(toDeduct) },
          },
          { new: true },
        )
        .lean<CreditLean>()
        .exec();

      if (updated) {
        lastUpdated = updated;
        remaining -= toDeduct;
      }
    }

    if (remaining > 0 || !lastUpdated) {
      throw new BadRequestException('Insufficient credits');
    }

    return toCreditEntity(lastUpdated);
  }

  async activateBySubscriptionId(subscriptionId: string): Promise<void> {
    if (!Types.ObjectId.isValid(subscriptionId)) return;
    await this.model
      .updateMany(
        { subscriptionId: new Types.ObjectId(subscriptionId) },
        {
          $set: {
            active: true,
            payment: PaymentStatusEnum.PAID,
            updatedAt: new Date(),
          },
        },
      )
      .exec();
  }

  async cancelBySubscriptionId(subscriptionId: string): Promise<void> {
    if (!Types.ObjectId.isValid(subscriptionId)) return;
    await this.model
      .updateMany(
        { subscriptionId: new Types.ObjectId(subscriptionId) },
        {
          $set: {
            active: false,
            payment: PaymentStatusEnum.CANCELED,
            updatedAt: new Date(),
          },
        },
      )
      .exec();
  }
}
