import { Inject, Injectable } from '@nestjs/common';

import { assertChatAccess } from '@/modules/chatbot/domain/chatOwnershipPolicy';
import { ChatActor } from '@/modules/chatbot/domain/chatTypes';
import { ChatResultsNotFoundError } from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';

@Injectable()
export class GetChatMessagesUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    chatId: string,
    page: number,
    pageSize: number,
    deviceId?: string | null,
  ) {
    const chat = await this.chats.findChatById(chatId);
    if (!chat) throw new ChatResultsNotFoundError();

    assertChatAccess(chat, actor, deviceId);

    const { messages, total } = await this.chats.findMessagesPaginated(
      chat.id,
      page,
      pageSize,
    );

    const items = messages.map((msg) => {
      const base = {
        _id: msg.id,
        createdAt: msg.createdAt,
        role: msg.role,
      };
      if (typeof msg.value === 'object' && msg.value !== null) {
        return { ...base, ...(msg.value as Record<string, unknown>) };
      }
      return { ...base, value: msg.value };
    });

    return {
      items,
      pagination: { page, pageSize, total },
    };
  }
}
