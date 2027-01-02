import { Inject, Injectable, Logger, Optional } from '@nestjs/common';

import { assertChatAccess } from '@/modules/chatbot/domain/chatOwnershipPolicy';
import {
  buildChatSystemPrompt,
  buildPreferencesPromptSection,
  getDefaultImagePrompt,
  hasUserPreferences,
  resolveChatModelEnum,
} from '@/modules/chatbot/domain/chatPromptPolicy';
import {
  ChatActor,
  ChatChannel,
  UploadedChatImage,
  UserProfileSnapshot,
} from '@/modules/chatbot/domain/chatTypes';
import {
  ChatNotFoundError,
  ChatUnauthenticatedError,
  ChatValidationError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  AI_COMPLETION_PROVIDER,
  AiCompletionProviderPort,
  InlineImageData,
} from '@/modules/chatbot/domain/ports/aiCompletionProvider.port';
import {
  CHAT_CONFIG,
  ChatConfigPort,
} from '@/modules/chatbot/domain/ports/chatConfig.port';
import {
  CHAT_IMAGE_STORAGE,
  ChatImageStoragePort,
} from '@/modules/chatbot/domain/ports/chatImageStorage.port';
import {
  CHAT_METRICS_REPOSITORY,
  ChatMetricsRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatMetricsRepository.port';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import { CREDIT_COSTS } from '@/modules/credits/domain/creditCosts';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import { RagQueryUseCase } from '@/modules/rag/application/useCases/ragQuery.useCase';
import { GetUserCapabilitiesUseCase } from '@/modules/subscriptions/application/useCases/getUserCapabilities.useCase';
import { ChatModelsEnum } from '@/Shared/Infrastructure/Common/Enum/ChatModels.enum';
import { SystemMessageEnum } from '@/Shared/Infrastructure/Common/Enum/SystemMessage.enum';
import {
  getCurrentLocale,
  normalizeLocale,
} from '@/Shared/Infrastructure/Helper/I18n.helper';

export interface SendChatMessageFile {
  originalname?: string;
  mimetype: string;
  size: number;
  bufferBase64: string;
}

export interface SendChatMessageInput {
  chatId: string;
  deviceId: string;
  value?: string;
  file?: SendChatMessageFile | null;
  files?: SendChatMessageFile[];
  lang?: string;
}

export interface SendChatMessageResult {
  _id: string | null;
  role: string;
  value: unknown;
  actions: unknown[];
  createdAt?: Date;
  creditsCharged?: number;
  remainingCredits?: number;
}

const MAX_CHAT_IMAGES = 5;

@Injectable()
export class SendChatMessageUseCase {
  private readonly logger = new Logger(SendChatMessageUseCase.name);

  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chats: ChatRepositoryPort,
    @Inject(CHAT_METRICS_REPOSITORY)
    private readonly metrics: ChatMetricsRepositoryPort,
    @Inject(AI_COMPLETION_PROVIDER)
    private readonly ai: AiCompletionProviderPort,
    @Inject(CHAT_IMAGE_STORAGE)
    private readonly imageStorage: ChatImageStoragePort,
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
    @Inject(CHAT_CONFIG)
    private readonly chatConfig: ChatConfigPort,
    private readonly ragQuery: RagQueryUseCase,
    @Optional()
    private readonly capabilities?: GetUserCapabilitiesUseCase,
  ) {}

  async execute(
    actor: ChatActor | null,
    input: SendChatMessageInput,
  ): Promise<SendChatMessageResult> {
    const text = (input.value ?? '').trim();
    const files: SendChatMessageFile[] =
      input.files && input.files.length > 0
        ? input.files
        : input.file
          ? [input.file]
          : [];

    if (!text && files.length === 0) {
      throw new ChatValidationError('validation.message_or_image_required');
    }

    if (files.length > MAX_CHAT_IMAGES) {
      throw new ChatValidationError('validation.max_chat_images');
    }

    if (files.length > 0 && actor?.id && this.capabilities) {
      const caps = await this.capabilities.execute(actor.id);
      if (!caps.canUseImages) {
        throw new ChatValidationError(
          'validation.images_requires_monthly_plan',
        );
      }
    }

    const requestAt = new Date();
    const startMs = Date.now();
    const deviceId = input.deviceId ?? '';
    const isWhatsApp = deviceId.startsWith('wa_');
    const channel: ChatChannel = isWhatsApp ? 'whatsapp' : 'web';
    const imageCount = files.length;
    const hasImage = imageCount > 0;
    const creditCost = hasImage
      ? imageCount * CREDIT_COSTS.IMAGE_ONLY +
        (text ? CREDIT_COSTS.CHAT_SIMPLE : 0)
      : CREDIT_COSTS.CHAT_SIMPLE;

    let resolved = false;
    let errorCode: string | null = null;
    let usedModel: ChatModelsEnum | null = null;
    let toxicity: number | null = null;

    try {
      if (text && text.length > 1000) {
        return {
          _id: null,
          role: 'system',
          value: SystemMessageEnum.MESSAGE_TOO_LONG.toString(),
          actions: [],
        };
      }

      const chat = await this.chats.findChatById(input.chatId);
      if (!chat) throw new ChatNotFoundError();

      assertChatAccess(chat, actor, deviceId);

      toxicity = text ? await this.ai.analyzeToxicity(text) : 0;
      if ((toxicity ?? 0) > 0.7) {
        return {
          _id: null,
          role: 'system',
          value: SystemMessageEnum.MESSAGE_BLOCKED_FOR_TOXICITY.toString(),
          actions: [],
        };
      }

      const createdBy = actor?.id
        ? {
            id: actor.id,
            names: actor.names ?? 'Anonymous',
            lastNames: actor.lastNames ?? '',
            picture: actor.picturePath ?? null,
          }
        : { id: null, names: 'Anonymous', lastNames: '', picture: null };

      if (actor?.id) {
        const hasCredits = await this.credits.hasAvailableCredits(
          actor.id,
          creditCost,
        );

        if (!hasCredits) {
          const soldOut = await this.chats.saveMessage({
            chatId: chat.id,
            role: 'system',
            value: SystemMessageEnum.CREDITS_SOLD_OUT.toString(),
            createdAt: new Date(),
          });

          return {
            _id: soldOut.id,
            role: soldOut.role,
            value: soldOut.value,
            actions: [],
            createdAt: soldOut.createdAt,
          };
        }
      }

      const savedImages: Array<{
        url: string | null;
        key: string | null;
        mimeType: string;
        size: number;
      }> = [];
      const inlineImages: InlineImageData[] = [];

      if (files.length > 0) {
        if (!actor?.id) throw new ChatUnauthenticatedError();

        const uploadedResults = await Promise.all(
          files.map(async (f) => {
            let uploaded: UploadedChatImage | null = null;
            try {
              uploaded = await this.imageStorage.uploadChatImage(
                actor.id,
                chat.id,
                {
                  originalname: f.originalname,
                  mimetype: f.mimetype,
                  size: f.size,
                  buffer: Buffer.from(f.bufferBase64, 'base64'),
                },
              );
            } catch (uploadError) {
              const msg =
                uploadError instanceof Error
                  ? uploadError.message
                  : String(uploadError);
              this.logger.warn(
                `No se pudo subir una imagen a S3; se continuará analizándola en memoria: ${msg}`,
              );
              uploaded = null;
            }
            return { file: f, uploaded };
          }),
        );

        for (const { file: f, uploaded } of uploadedResults) {
          savedImages.push({
            url: uploaded?.fullUrl ?? null,
            key: uploaded?.key ?? null,
            mimeType: uploaded?.mimeType ?? f.mimetype,
            size: uploaded?.size ?? f.size,
          });
          inlineImages.push({
            mimeType: f.mimetype,
            base64Data: f.bufferBase64,
          });
        }
      }

      const historyWithoutLastUser = await this.chats.getRecentMessages(
        chat.id,
        this.chatConfig.historyLimit,
      );

      const ragHits =
        !isWhatsApp && text ? await this.ragQuery.search(text, 4) : [];
      const ragContext = ragHits.length
        ? `\n\n### CONTEXTO (RAG)\n${ragHits.map((h) => `- ${h}`).join('\n')}\n`
        : '';

      const prompts = await this.chats.getAllActivePrompts();
      const alternativesSection = prompts.length
        ? prompts.map((row) => `- ${row.name}`).join('\n')
        : '';

      let effectiveProfile: Partial<UserProfileSnapshot> = {
        name: actor?.names && actor.names !== 'Anonymous' ? actor.names : '',
        jobTitle: chat.jobTitle,
        favoriteFoods: chat.favoriteFoods,
        medicalConsiderations: chat.medicalConsiderations,
        funFact: chat.funFact,
        perspectives: chat.perspectives,
        voiceTones: chat.voiceTones,
      };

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
        if (hasUserPreferences(userProfile) && userProfile) {
          effectiveProfile = userProfile;
        }
      }

      const preferencesSection =
        buildPreferencesPromptSection(effectiveProfile);

      const locale = input.lang
        ? normalizeLocale(input.lang)
        : getCurrentLocale();

      const systemPrompt = buildChatSystemPrompt({
        isWhatsApp,
        alternativesSection,
        ragContext,
        hasHistory: historyWithoutLastUser.length > 0,
        preferencesSection,
        lang: locale,
      });

      const defaultImagePrompt = getDefaultImagePrompt(
        locale,
        inlineImages.length > 1,
      );

      const completion = await this.ai.completeChat({
        history: historyWithoutLastUser,
        currentText:
          text || (inlineImages.length > 0 ? defaultImagePrompt : ''),
        inlineImage: inlineImages[0] ?? null,
        inlineImages,
        systemPrompt,
        expectJson: !isWhatsApp,
      });

      toxicity = Math.max(toxicity ?? 0, completion.safetyToxicityScore);
      resolved = !completion.isError;
      if (completion.isRateLimited) {
        errorCode = 'RATE_LIMIT_EXCEEDED';
      } else if (completion.isError) {
        errorCode = 'AI_ERROR';
      }
      usedModel = resolveChatModelEnum(
        completion.modelUsed,
        this.chatConfig.geminiModel,
      );

      // Si la IA falló (ej. 503 UNAVAILABLE o 429), no guardamos el turno ni consumimos
      // créditos ni oportunidades gratuitas de invitado; la métrica igual registra el fallo.
      if (!resolved) {
        return {
          _id: null,
          role: 'model',
          value: completion.content,
          actions: [],
          createdAt: new Date(),
        };
      }

      await this.chats.saveMessage({
        chatId: chat.id,
        role: 'user',
        value:
          savedImages.length > 0
            ? {
                text,
                image: savedImages[0],
                images: savedImages,
              }
            : text,
        toxicity: toxicity ?? 0,
        createdBy,
        deviceId,
        createdAt: new Date(),
      });

      if (text) {
        await this.chats.updateChatNameIfEmpty(chat.id, text);
      }

      // Solo se descuenta el crédito si la IA respondió sin error.
      let creditsCharged = 0;
      let remainingCredits: number | undefined;
      if (actor?.id) {
        await this.credits.consumeCreditDynamic(
          {
            _id: actor.id,
            names: actor.names,
            lastNames: actor.lastNames,
            picturePath: actor.picturePath ?? '',
          },
          creditCost,
        );
        creditsCharged = creditCost;
        if (typeof this.credits.getUserBalance === 'function') {
          const balance = await this.credits.getUserBalance(actor.id);
          remainingCredits = balance.availableCredits;
        }
      }

      let content = completion.content;

      if (isWhatsApp) {
        const rawValue = (content as { value?: unknown } | null)?.value;
        let plain =
          typeof content === 'string'
            ? content
            : typeof rawValue === 'string'
              ? rawValue
              : '';

        plain = plain
          .replace(/```[\s\S]*?```/g, '')
          .replace(/[*_`]/g, '')
          .replace(/\n{3,}/g, '\n\n')
          .trim();

        if (plain.length > 1200) plain = plain.slice(0, 1200).trim() + '…';
        content = plain;
      }

      if (typeof content === 'string' && content.length > 1000) {
        content = content.slice(0, 1000);
      }

      if (content && typeof content === 'object') {
        const obj = content as Record<string, unknown>;
        if (typeof obj.name === 'string' && obj.name) {
          await this.chats.updateChatNameIfEmpty(chat.id, obj.name);
          delete obj.name;
        }
      }

      const modelMessage = await this.chats.saveMessage({
        chatId: chat.id,
        role: 'model',
        value: content,
        model: usedModel,
        deviceId,
        createdAt: new Date(),
      });

      if (isWhatsApp) {
        return {
          _id: modelMessage.id,
          role: 'model',
          value: content,
          actions: [],
          createdAt: modelMessage.createdAt,
        };
      }

      const objContent =
        typeof content === 'object' && content !== null
          ? (content as Record<string, unknown>)
          : null;

      const value =
        objContent && Object.prototype.hasOwnProperty.call(objContent, 'value')
          ? objContent.value
          : content;

      const actions =
        objContent && Array.isArray(objContent.actions)
          ? objContent.actions.map((act: unknown) =>
              typeof act === 'string'
                ? act
                : (act as { name?: string } | null)?.name,
            )
          : [];

      return {
        _id: modelMessage.id,
        role: 'model',
        value,
        actions,
        createdAt: modelMessage.createdAt,
        ...(creditsCharged > 0 && { creditsCharged }),
        ...(remainingCredits !== undefined && { remainingCredits }),
      };
    } catch (error) {
      resolved = false;
      errorCode = error instanceof Error ? error.name : 'UNKNOWN_ERROR';
      throw error;
    } finally {
      try {
        await this.metrics.create({
          chatId: input.chatId,
          userId: actor?.id ?? null,
          deviceId,
          channel,
          requestAt,
          responseAt: new Date(),
          responseTimeMs: Math.max(0, Date.now() - startMs),
          resolved,
          hasImage,
          toxicity: typeof toxicity === 'number' ? toxicity : null,
          model: usedModel,
          errorCode,
        });
      } catch {
        // no romper el chat si falla la métrica
      }
    }
  }
}
