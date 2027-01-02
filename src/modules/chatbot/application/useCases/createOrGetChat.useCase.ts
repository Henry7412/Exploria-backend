import { Inject, Injectable } from '@nestjs/common';

import { hasUserPreferences } from '@/modules/chatbot/domain/chatPromptPolicy';
import { ChatActor, ChatPreferences } from '@/modules/chatbot/domain/chatTypes';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';

export const GUEST_CHAT_INACTIVITY_MS = 2 * 60 * 60 * 1000; // 2 horas
export const USER_CHAT_INACTIVITY_MS = 12 * 60 * 60 * 1000; // 12 horas

export interface CreateOrGetChatOptions {
  forceNew?: boolean;
}

@Injectable()
export class CreateOrGetChatUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    deviceId: string,
    options?: CreateOrGetChatOptions,
  ): Promise<{ chat: ChatPreferences; justCreated: boolean }> {
    const userId = actor?.id ?? null;
    const forceNew = Boolean(options?.forceNew);

    let chat = forceNew
      ? null
      : await this.chats.findLatestChat({ deviceId, userId });
    let justCreated = false;

    if (chat) {
      const lastActivity = chat.updatedAt ?? chat.createdAt ?? null;
      const thresholdMs = userId
        ? USER_CHAT_INACTIVITY_MS
        : GUEST_CHAT_INACTIVITY_MS;

      if (lastActivity && Date.now() - lastActivity.getTime() >= thresholdMs) {
        const msgCount = await this.chats.countUserMessages(chat.id);
        // Solo crea uno nuevo si el anterior tenía mensajes (evita chats vacíos duplicados).
        if (msgCount > 0) {
          chat = null;
        }
      }
    }

    if (!chat) {
      chat = await this.chats.createChat(actor, deviceId, true);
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
