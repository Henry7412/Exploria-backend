import { Inject, Injectable, Logger } from '@nestjs/common';

import {
  buildChatSystemPrompt,
  resolveChatModelEnum,
} from '@/modules/chatbot/domain/chatPromptPolicy';
import {
  ChatActor,
  ChatChannel,
  UploadedChatImage,
} from '@/modules/chatbot/domain/chatTypes';
import {
  ChatForbiddenError,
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
import { ChatModelsEnum } from '@/Shared/Infrastructure/Common/Enum/ChatModels.enum';
import { SystemMessageEnum } from '@/Shared/Infrastructure/Common/Enum/SystemMessage.enum';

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
}

const DEFAULT_IMAGE_ONLY_PROMPT =
  'Identifica este lugar, plato o elemento turístico en Lima y ofrece información útil y recomendaciones relacionadas.';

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
  ) {}

  async execute(actor: ChatActor | null, input: SendChatMessageInput) {
    const text = (input.value ?? '').trim();
    const file = input.file ?? null;

    if (!text && !file) {
      throw new ChatValidationError('Debe enviar un mensaje o una imagen.');
    }

    const requestAt = new Date();
    const startMs = Date.now();
    const deviceId = input.deviceId ?? '';
    const isWhatsApp = deviceId.startsWith('wa_');
    const channel: ChatChannel = isWhatsApp ? 'whatsapp' : 'web';
    const hasImage = Boolean(file);
    const creditCost = hasImage
      ? text
        ? CREDIT_COSTS.IMAGE_WITH_TEXT
        : CREDIT_COSTS.IMAGE_ONLY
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

      if (actor?.id && chat.createdById !== actor.id) {
        throw new ChatForbiddenError();
      }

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

      let uploadedImage: UploadedChatImage | null = null;
      let inlineImage: InlineImageData | null = null;

      if (file) {
        if (!actor?.id) throw new ChatUnauthenticatedError();

        try {
          uploadedImage = await this.imageStorage.uploadChatImage(
            actor.id,
            chat.id,
            {
              originalname: file.originalname,
              mimetype: file.mimetype,
              size: file.size,
              buffer: Buffer.from(file.bufferBase64, 'base64'),
            },
          );
        } catch (uploadError) {
          const msg =
            uploadError instanceof Error
              ? uploadError.message
              : String(uploadError);
          this.logger.warn(
            `No se pudo subir la imagen a S3; se continuará analizando la imagen en memoria: ${msg}`,
          );
          uploadedImage = null;
        }

        inlineImage = {
          mimeType: file.mimetype,
          base64Data: file.bufferBase64,
        };
      }

      await this.chats.saveMessage({
        chatId: chat.id,
        role: 'user',
        value: file
          ? {
              text,
              image: {
                url: uploadedImage?.fullUrl ?? null,
                key: uploadedImage?.key ?? null,
                mimeType: uploadedImage?.mimeType ?? file.mimetype,
                size: uploadedImage?.size ?? file.size,
              },
            }
          : text,
        toxicity: toxicity ?? 0,
        createdBy,
        deviceId,
        createdAt: new Date(),
      });

      const history = await this.chats.getRecentMessages(
        chat.id,
        this.chatConfig.historyLimit,
      );
      const historyWithoutLastUser =
        history.length && history[history.length - 1]?.role === 'user'
          ? history.slice(0, -1)
          : history;

      const ragHits =
        !isWhatsApp && text ? await this.ragQuery.search(text, 4) : [];
      const ragContext = ragHits.length
        ? `\n\n### CONTEXTO (RAG)\n${ragHits.map((h) => `- ${h}`).join('\n')}\n`
        : '';

      const prompts = await this.chats.getAllActivePrompts();
      const alternativesSection = prompts.length
        ? prompts.map((row) => `- ${row.name}`).join('\n')
        : '';

      const systemPrompt = buildChatSystemPrompt({
        isWhatsApp,
        alternativesSection,
        ragContext,
      });

      const completion = await this.ai.completeChat({
        history: historyWithoutLastUser,
        currentText: text || (inlineImage ? DEFAULT_IMAGE_ONLY_PROMPT : ''),
        inlineImage,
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

      // Solo se descuenta el crédito si la IA respondió sin error.
      if (actor?.id && resolved) {
        await this.credits.consumeCreditDynamic(
          {
            _id: actor.id,
            names: actor.names,
            lastNames: actor.lastNames,
            picturePath: actor.picturePath ?? '',
          },
          creditCost,
        );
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
