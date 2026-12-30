import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { ChatChannel } from '@/modules/chatbot/domain/chatTypes';
import {
  ChatMetricsRepositoryPort,
  ChatMetricsSummary,
  CreateChatMetricInput,
} from '@/modules/chatbot/domain/ports/chatMetricsRepository.port';
import { ChatMetricDocument } from '@/modules/chatbot/infrastructure/persistence/chatMetrics.schema';

@Injectable()
export class MongoChatMetricsRepository implements ChatMetricsRepositoryPort {
  constructor(
    @InjectModel('ChatMetric')
    private readonly model: Model<ChatMetricDocument>,
  ) {}

  async create(input: CreateChatMetricInput): Promise<void> {
    await this.model.create({
      chatId: new Types.ObjectId(input.chatId),
      userId: input.userId ? new Types.ObjectId(input.userId) : null,
      deviceId: input.deviceId,
      channel: input.channel,
      requestAt: input.requestAt,
      responseAt: input.responseAt,
      responseTimeMs: input.responseTimeMs,
      resolved: input.resolved,
      hasImage: input.hasImage,
      toxicity: input.toxicity,
      model: input.model,
      errorCode: input.errorCode,
    });
  }

  async list(params: {
    from?: Date;
    to?: Date;
    chatId?: string;
    userId?: string;
    channel?: ChatChannel;
    limit?: number;
  }): Promise<Record<string, unknown>[]> {
    const filter: Record<string, unknown> = {};

    if (params.from || params.to) {
      const createdAt: Record<string, Date> = {};
      if (params.from) createdAt.$gte = params.from;
      if (params.to) createdAt.$lte = params.to;
      filter.createdAt = createdAt;
    }

    if (params.chatId) filter.chatId = new Types.ObjectId(params.chatId);
    if (params.userId) filter.userId = new Types.ObjectId(params.userId);
    if (params.channel) filter.channel = params.channel;

    const limit = Math.min(Math.max(params.limit ?? 200, 1), 1000);

    return this.model
      .aggregate<Record<string, unknown>>([
        { $match: filter },
        { $sort: { createdAt: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'userDoc',
          },
        },
        {
          $addFields: {
            user: {
              $let: {
                vars: { u: { $arrayElemAt: ['$userDoc', 0] } },
                in: {
                  $cond: [
                    { $ifNull: ['$$u', false] },
                    {
                      names: '$$u.names',
                      lastNames: '$$u.lastNames',
                      username: '$$u.username',
                    },
                    null,
                  ],
                },
              },
            },
          },
        },
        { $project: { userDoc: 0 } },
      ])
      .exec();
  }

  async summary(params: {
    from?: Date;
    to?: Date;
    channel?: ChatChannel;
  }): Promise<ChatMetricsSummary> {
    const match: Record<string, unknown> = {};

    if (params.from || params.to) {
      const createdAt: Record<string, Date> = {};
      if (params.from) createdAt.$gte = params.from;
      if (params.to) createdAt.$lte = params.to;
      match.createdAt = createdAt;
    }

    if (params.channel) match.channel = params.channel;

    const agg = await this.model
      .aggregate<ChatMetricsSummary>([
        { $match: match },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            avgResponseTimeMs: { $avg: '$responseTimeMs' },
            resolvedCount: {
              $sum: { $cond: ['$resolved', 1, 0] },
            },
          },
        },
        {
          $project: {
            _id: 0,
            count: 1,
            avgResponseTimeMs: { $round: ['$avgResponseTimeMs', 0] },
            resolvedCount: 1,
            fcrPercent: {
              $cond: [
                { $eq: ['$count', 0] },
                0,
                {
                  $round: [
                    {
                      $multiply: [
                        { $divide: ['$resolvedCount', '$count'] },
                        100,
                      ],
                    },
                    2,
                  ],
                },
              ],
            },
          },
        },
      ])
      .exec();

    return (
      agg[0] ?? {
        count: 0,
        avgResponseTimeMs: 0,
        resolvedCount: 0,
        fcrPercent: 0,
      }
    );
  }
}
