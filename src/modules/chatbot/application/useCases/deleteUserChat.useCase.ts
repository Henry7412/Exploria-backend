import { Inject, Injectable } from '@nestjs/common';

import { ChatActor } from '@/modules/chatbot/domain/chatTypes';
import {
  ChatForbiddenError,
  ChatNotFoundError,
  ChatUnauthenticatedError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';

@Injectable()
export class DeleteUserChatUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    chatId: string,
  ): Promise<{ deleted: boolean; chatId: string }> {
    if (!actor?.id) {
      throw new ChatUnauthenticatedError();
    }

    const chat = await this.chats.findChatById(chatId);
    if (!chat) {
      throw new ChatNotFoundError();
    }

    if (chat.createdById !== actor.id) {
      throw new ChatForbiddenError();
    }

    if (this.chats.softDeleteChat) {
      await this.chats.softDeleteChat(chat.id);
    }

    return { deleted: true, chatId: chat.id };
  }
}
