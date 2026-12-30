import { Inject, Injectable } from '@nestjs/common';

import { ChatChannel } from '@/modules/chatbot/domain/chatTypes';
import {
  CHAT_METRICS_REPOSITORY,
  ChatMetricsRepositoryPort,
  ChatMetricsSummary,
} from '@/modules/chatbot/domain/ports/chatMetricsRepository.port';

@Injectable()
export class GetChatMetricsUseCase {
  constructor(
    @Inject(CHAT_METRICS_REPOSITORY)
    private readonly metrics: ChatMetricsRepositoryPort,
  ) {}

  summary(params: {
    from?: Date;
    to?: Date;
    channel?: ChatChannel;
  }): Promise<ChatMetricsSummary> {
    return this.metrics.summary(params);
  }

  list(params: {
    from?: Date;
    to?: Date;
    chatId?: string;
    userId?: string;
    channel?: ChatChannel;
    limit?: number;
  }): Promise<Record<string, unknown>[]> {
    return this.metrics.list(params);
  }
}
