import { Inject, Injectable } from '@nestjs/common';

import { hasUserPreferences } from '@/modules/chatbot/domain/chatPromptPolicy';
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

    let userMode = Boolean(chat.user);
    const chatHasOwnPrefs = Boolean(
      (chat.jobTitle ?? '').trim() ||
      (chat.favoriteFoods ?? '').trim() ||
      (chat.medicalConsiderations ?? '').trim() ||
      (chat.funFact ?? '').trim() ||
      (chat.perspectives?.length ?? 0) > 0 ||
      (chat.voiceTones?.length ?? 0) > 0,
    );

    if (actor?.id && (chat.user || !chatHasOwnPrefs)) {
      const userProfile = await this.chats.findUserProfileById(actor.id);
      if (userProfile && (chat.user || hasUserPreferences(userProfile))) {
        preferences = {
          medicalConsiderations: userProfile.medicalConsiderations || '',
          favoriteFoods: userProfile.favoriteFoods || '',
          jobTitle: userProfile.jobTitle || '',
          funFact: userProfile.funFact || '',
          perspectives: userProfile.perspectives || [],
          voiceTones: userProfile.voiceTones || [],
        };
        userMode = true;
      }
    }

    return {
      chat: {
        _id: chat.id,
        ...preferences,
        user: userMode,
      },
      justCreated,
    };
  }
}
