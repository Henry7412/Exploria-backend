import { Inject, Injectable } from '@nestjs/common';

import { ChatActor } from '@/modules/chatbot/domain/chatTypes';
import {
  ChatResultsNotFoundError,
  ChatUserNotFoundError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
  UpdateChatMemoryInput,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

@Injectable()
export class SyncChatMemoryUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    chatId: string,
    input: UpdateChatMemoryInput,
  ) {
    const chat = await this.chats.findChatById(chatId);
    if (!chat) throw new ChatResultsNotFoundError();

    if (input.user === true && actor?.id) {
      const updated = await this.users.updateChatPreferences(actor.id, {
        jobTitle: input.jobTitle,
        favoriteFoods: input.favoriteFoods,
        medicalConsiderations: input.medicalConsiderations,
        funFact: input.funFact,
        perspectives: input.perspectives,
        voiceTones: input.voiceTones,
      });
      if (!updated) throw new ChatUserNotFoundError();

      await this.chats.updateChatMemory(chatId, { ...input, user: true });
    } else {
      await this.chats.updateChatMemory(chatId, { ...input, user: false });
    }

    const message = await this.chats.saveMessage({
      chatId: chat.id,
      role: 'system',
      value: 'MEMORY_UPDATED',
      deviceId: input.deviceId ?? chat.deviceId,
      createdAt: new Date(),
    });

    return {
      data: {
        _id: message.id,
        role: message.role,
        value: message.value,
        createdAt: message.createdAt,
      },
    };
  }
}
