import { Inject, Injectable } from '@nestjs/common';

import {
  ChatActor,
  ChatSummaryRecord,
} from '@/modules/chatbot/domain/chatTypes';
import { ChatUnauthenticatedError } from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';

@Injectable()
export class ListUserChatsUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    limit = 30,
  ): Promise<{ items: ChatSummaryRecord[] }> {
    if (!actor?.id) {
      throw new ChatUnauthenticatedError();
    }

    const items = this.chats.listUserChats
      ? await this.chats.listUserChats(actor.id, limit)
      : [];

    return { items };
  }
}
