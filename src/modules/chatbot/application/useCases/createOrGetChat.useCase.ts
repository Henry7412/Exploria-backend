import { Inject, Injectable } from '@nestjs/common';

import { ChatActor, ChatPreferences } from '@/modules/chatbot/domain/chatTypes';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';

@Injectable()
export class CreateOrGetChatUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    deviceId: string,
  ): Promise<{ chat: ChatPreferences; justCreated: boolean }> {
    const userId = actor?.id ?? null;

    let chat = await this.chats.findLatestChat({ deviceId, userId });
    let justCreated = false;

    if (!chat) {
      chat = await this.chats.createChat(actor, deviceId);
      justCreated = true;
    }

    let preferences: Omit<ChatPreferences, '_id' | 'user'> = {
      medicalConsiderations: chat.medicalConsiderations || '',
      favoriteFoods: chat.favoriteFoods || '',
      jobTitle: chat.jobTitle || '',
      funFact: chat.funFact || '',
      perspectives: chat.perspectives || [],
      voiceTones: chat.voiceTones || [],
    };

    if (chat.user && actor?.id) {
      const userProfile = await this.chats.findUserProfileById(actor.id);
      if (userProfile) {
        preferences = {
          medicalConsiderations: userProfile.medicalConsiderations || '',
          favoriteFoods: userProfile.favoriteFoods || '',
          jobTitle: userProfile.jobTitle || '',
          funFact: userProfile.funFact || '',
          perspectives: userProfile.perspectives || [],
          voiceTones: userProfile.voiceTones || [],
        };
      }
    }

    return {
      chat: {
        _id: chat.id,
        ...preferences,
        user: chat.user ?? false,
      },
      justCreated,
    };
  }
}
