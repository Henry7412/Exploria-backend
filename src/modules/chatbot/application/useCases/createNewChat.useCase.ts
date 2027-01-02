import { Inject, Injectable } from '@nestjs/common';

import { ChatActor } from '@/modules/chatbot/domain/chatTypes';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';

@Injectable()
export class CreateNewChatUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    deviceId: string,
  ): Promise<{ chat: { _id: string } }> {
    const currentChat = await this.chats.findCurrentChat(
      deviceId,
      actor?.id ?? null,
    );
    if (currentChat) {
      await this.chats.setCurrentFalse(currentChat.id);
    }

    const created = await this.chats.createChat(actor, deviceId, true);
    return { chat: { _id: created.id } };
  }
}
