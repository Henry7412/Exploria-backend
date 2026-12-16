import { ChatChannel } from '@/modules/chatbot/domain/chatTypes';

export const CHAT_METRICS_REPOSITORY = Symbol('CHAT_METRICS_REPOSITORY');

export interface CreateChatMetricInput {
  chatId: string;
  userId: string | null;
  deviceId: string;
  channel: ChatChannel;
  requestAt: Date;
  responseAt: Date;
  responseTimeMs: number;
  resolved: boolean;
  hasImage: boolean;
  toxicity: number | null;
  model: string | null;
  errorCode: string | null;
}

export interface ChatMetricsSummary {
  count: number;
  avgResponseTimeMs: number;
  resolvedCount: number;
  fcrPercent: number;
}

export interface ChatMetricsRepositoryPort {
  create(input: CreateChatMetricInput): Promise<void>;
  summary(params: {
    from?: Date;
    to?: Date;
    channel?: ChatChannel;
  }): Promise<ChatMetricsSummary>;
  list(params: {
    from?: Date;
    to?: Date;
    chatId?: string;
    userId?: string;
    channel?: ChatChannel;
    limit?: number;
  }): Promise<Record<string, unknown>[]>;
}
