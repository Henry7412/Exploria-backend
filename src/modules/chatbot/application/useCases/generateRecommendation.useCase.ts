import { Inject, Injectable, Logger } from '@nestjs/common';

import { assertChatAccess } from '@/modules/chatbot/domain/chatOwnershipPolicy';
import {
  formatConversationHistory,
  hasUserPreferences,
  resolveChatModelEnum,
} from '@/modules/chatbot/domain/chatPromptPolicy';
import {
  ChatActor,
  ChatRecord,
  UserProfileSnapshot,
} from '@/modules/chatbot/domain/chatTypes';
import {
  ChatNotFoundError,
  ChatResultsNotFoundError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  AI_COMPLETION_PROVIDER,
  AiCompletionProviderPort,
} from '@/modules/chatbot/domain/ports/aiCompletionProvider.port';
import {
  CHAT_CONFIG,
  ChatConfigPort,
} from '@/modules/chatbot/domain/ports/chatConfig.port';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import { CREDIT_COSTS } from '@/modules/credits/domain/creditCosts';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import { ActionTypeEnum } from '@/Shared/Infrastructure/Common/Enum/ActionType.enum';
import { ChatActionsEnum } from '@/Shared/Infrastructure/Common/Enum/ChatActions.enum';
import { SystemMessageEnum } from '@/Shared/Infrastructure/Common/Enum/SystemMessage.enum';
import {
  getCurrentLocale,
  normalizeLocale,
} from '@/Shared/Infrastructure/Helper/I18n.helper';

export interface GenerateRecommendationInput {
  action: ActionTypeEnum;
  chatId: string | null;
  deviceId: string;
  lang?: string;
}

export interface GenerateRecommendationResult {
  _id?: string | null;
  role?: string;
  value: unknown;
  actions?: string[];
  recommendations?: Array<Record<string, unknown>>;
  createdAt: Date;
  creditsCharged?: number;
  remainingCredits?: number;
}

const emptyProfile = (): UserProfileSnapshot => ({
  name: '',
  jobTitle: '',
  interest: [],
  hobbies: '',
  languages: ['ES'],
  aboutMe: '',
  age: null,
  nationality: 'Perú',
  favoriteFoods: '',
  medicalConsiderations: '',
  funFact: '',
  perspectives: [],
  voiceTones: [],
});

@Injectable()
export class GenerateRecommendationUseCase {
  private readonly logger = new Logger(GenerateRecommendationUseCase.name);

  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
    @Inject(AI_COMPLETION_PROVIDER)
    private readonly ai: AiCompletionProviderPort,
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
    @Inject(CHAT_CONFIG)
    private readonly chatConfig: ChatConfigPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    input: GenerateRecommendationInput,
  ): Promise<GenerateRecommendationResult> {
    let chat: ChatRecord | null = null;

    if (input.chatId) {
      chat = await this.chats.findChatById(input.chatId);
      if (!chat) throw new ChatNotFoundError();

      assertChatAccess(chat, actor, input.deviceId);
    }

    const shouldChargeUser = Boolean(actor?.id && !chat?.businessPath);
    if (shouldChargeUser && actor) {
      const hasCredits = await this.credits.hasAvailableCredits(
        actor.id,
        CREDIT_COSTS.PERSONALIZED_RECOMMENDATIONS,
      );

      if (!hasCredits) {
        const soldOut = await this.chats.saveMessage({
          chatId: input.chatId,
          role: 'system',
          value: SystemMessageEnum.CREDITS_SOLD_OUT.toString(),
          createdAt: new Date(),
        });

        return {
          _id: soldOut.id,
          role: soldOut.role,
          value: soldOut.value,
          createdAt: soldOut.createdAt,
        };
      }
    }

    const allPrompts = await this.chats.getAllActivePrompts();
    const promptRequested = allPrompts.find(
      (p) => p.name === String(input.action),
    );
    if (!promptRequested) throw new ChatResultsNotFoundError();

    const alternativePrompts = allPrompts.filter(
      (p) => p.name !== String(input.action),
    );

    const preferences = await this.resolveProfile(actor, chat);
    const requestLocale = input.lang
      ? normalizeLocale(input.lang)
      : getCurrentLocale();
    const preferredLang =
      requestLocale.toUpperCase() || preferences.languages[0] || 'ES';

    const recentMessages = input.chatId
      ? await this.chats.getRecentMessages(
          input.chatId,
          this.chatConfig.historyLimit,
        )
      : [];
    const conversationHistory = formatConversationHistory(recentMessages);

    try {
      const contextText =
        promptRequested.promptIntro ||
        promptRequested.shortIntro ||
        promptRequested.name;

      const aiResponse = await this.ai.recommendTravelHighlights({
        contextText,
        profile: preferences,
        preferredLang,
        promptRequested,
        alternativePrompts,
        isAuthenticated: Boolean(actor?.id),
        conversationHistory,
      });

      if (aiResponse?.name && input.chatId) {
        await this.chats.updateChatNameIfEmpty(input.chatId, aiResponse.name);
        delete aiResponse.name;
      }

      if (
        !aiResponse ||
        !Array.isArray(aiResponse.recommendations) ||
        aiResponse.recommendations.length === 0
      ) {
        return {
          value: SystemMessageEnum.NO_RECOMMENDATIONS_FOUND.toString(),
          actions: [ChatActionsEnum.UPDATE_PREFERENCES.toString()],
          recommendations: [],
          createdAt: new Date(),
        };
      }

      let actions = Array.isArray(aiResponse.actions)
        ? aiResponse.actions
            .map((a) =>
              typeof a === 'string' ? a : (a as { code?: string } | null)?.code,
            )
            .filter((a): a is string => Boolean(a))
        : [];

      actions = actions.slice(0, 3);
      if (!actor?.id && !actions.includes(ChatActionsEnum.SIGN_IN)) {
        actions.push(ChatActionsEnum.SIGN_IN);
      }

      const recommendations = aiResponse.recommendations.map((rec, idx) => ({
        ...rec,
        external: idx === 0 ? false : rec.external,
      }));

      // Solo se descuenta el crédito cuando se generaron recomendaciones válidas.
      let creditsCharged = 0;
      let remainingCredits: number | undefined;
      if (shouldChargeUser && actor) {
        await this.credits.consumeCreditDynamic(
          {
            _id: actor.id,
            names: actor.names,
            lastNames: actor.lastNames,
            picturePath: actor.picturePath ?? '',
          },
          CREDIT_COSTS.PERSONALIZED_RECOMMENDATIONS,
        );
        creditsCharged = CREDIT_COSTS.PERSONALIZED_RECOMMENDATIONS;
        if (typeof this.credits.getUserBalance === 'function') {
          const balance = await this.credits.getUserBalance(actor.id);
          remainingCredits = balance.availableCredits;
        }
      }

      if (input.chatId) {
        const actionText = (
          promptRequested.shortIntro ||
          promptRequested.promptIntro ||
          String(input.action)
        ).trim();
        const lastMsg = recentMessages[recentMessages.length - 1];
        const lastIsSameUserAction =
          lastMsg?.role === 'user' && lastMsg.value === actionText;

        if (!lastIsSameUserAction) {
          await this.chats.saveMessage({
            chatId: input.chatId,
            role: 'user',
            value: actionText,
            createdBy: actor?.id
              ? {
                  id: actor.id,
                  names: actor.names,
                  lastNames: actor.lastNames,
                  picture: actor.picturePath ?? null,
                }
              : { id: null, names: 'Anonymous', lastNames: '', picture: null },
            deviceId: input.deviceId,
            createdAt: new Date(),
          });
        }
        await this.chats.updateChatNameIfEmpty(input.chatId, actionText);
      }

      const savedMessage = await this.chats.saveMessage({
        chatId: input.chatId,
        role: 'model',
        value: {
          value: aiResponse.value,
          actions,
          recommendations,
        },
        model: resolveChatModelEnum(undefined, this.chatConfig.geminiModel),
        deviceId: input.deviceId,
        createdAt: new Date(),
      });

      return {
        _id: savedMessage.id,
        value: aiResponse.value,
        actions,
        recommendations,
        createdAt: savedMessage.createdAt,
        ...(creditsCharged > 0 && { creditsCharged }),
        ...(remainingCredits !== undefined && { remainingCredits }),
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Error prompt request: ${msg}`);
      return {
        value: SystemMessageEnum.RECOMMENDATION_GENERATION_FAILED.toString(),
        actions: [],
        recommendations: [],
        createdAt: new Date(),
      };
    }
  }

  private async resolveProfile(
    actor: ChatActor | null,
    chat: ChatRecord | null,
  ): Promise<UserProfileSnapshot> {
    if (actor?.id) {
      const userProfile = await this.chats.findUserProfileById(actor.id);
      if (hasUserPreferences(userProfile) && userProfile) {
        return userProfile;
      }
    }

    if (chat) {
      return {
        ...emptyProfile(),
        jobTitle: chat.jobTitle,
        favoriteFoods: chat.favoriteFoods,
        medicalConsiderations: chat.medicalConsiderations,
        funFact: chat.funFact,
        perspectives: chat.perspectives,
        voiceTones: chat.voiceTones,
      };
    }

    return emptyProfile();
  }
}
