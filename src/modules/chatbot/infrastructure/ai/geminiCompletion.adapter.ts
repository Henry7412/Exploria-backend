import { Injectable } from '@nestjs/common';

import {
  ChatMessageRecord,
  PromptRecord,
  UserProfileSnapshot,
} from '@/modules/chatbot/domain/chatTypes';
import {
  AiChatCompletionResult,
  AiCompletionProviderPort,
  AiRecommendationResult,
  InlineImageData,
} from '@/modules/chatbot/domain/ports/aiCompletionProvider.port';
import { GeminiService } from '@/Shared/Infrastructure/Common/Gemini/Service/Gemini.service';
import {
  GeminiPart,
  messageToText,
  toGeminiMsgFromDb,
} from '@/Shared/Infrastructure/Common/Gemini/Utils/ChatGeminiCompletion.utils';
import { PerspectiveService } from '@/Shared/Infrastructure/Interceptor/GeminiInterceptor/PerspectiveService';

@Injectable()
export class GeminiCompletionAdapter implements AiCompletionProviderPort {
  constructor(
    private readonly gemini: GeminiService,
    private readonly perspective: PerspectiveService,
  ) {}

  analyzeToxicity(text: string): Promise<number> {
    return this.perspective.analyzeToxicity(text);
  }

  async completeChat(params: {
    history: ChatMessageRecord[];
    currentText: string;
    inlineImage?: InlineImageData | null;
    inlineImages?: InlineImageData[];
    systemPrompt: string;
    expectJson: boolean;
  }): Promise<AiChatCompletionResult> {
    const historyParts = params.history
      .map((msg) => {
        if (msg.role === 'system') {
          const text = messageToText(msg.value).trim();
          return text
            ? { role: 'model' as const, parts: [{ text }] as GeminiPart[] }
            : null;
        }
        return toGeminiMsgFromDb(msg);
      })
      .filter((item): item is { role: 'user' | 'model'; parts: GeminiPart[] } =>
        Boolean(item),
      );

    const currentUserParts: GeminiPart[] = [];
    if (params.currentText) {
      currentUserParts.push({ text: params.currentText });
    }
    const imagesToAttach =
      params.inlineImages && params.inlineImages.length > 0
        ? params.inlineImages
        : params.inlineImage
          ? [params.inlineImage]
          : [];
    for (const img of imagesToAttach) {
      currentUserParts.push({
        inlineData: {
          mimeType: img.mimeType,
          data: img.base64Data,
        },
      });
    }
    if (currentUserParts.length === 0) {
      currentUserParts.push({ text: '' });
    }

    const conversation = [
      ...historyParts,
      { role: 'user' as const, parts: currentUserParts },
    ];

    const meta = await this.gemini.chatWithHistoryMeta(
      conversation as never,
      params.systemPrompt,
      { expectJson: params.expectJson },
    );

    const safetyToxicityScore = this.perspective.scoreFromSafetyRatings(
      meta.safetyRatings,
    );

    return {
      content: meta.content,
      modelUsed: meta.modelUsed,
      isError: Boolean(meta.isError),
      isRateLimited: Boolean(meta.isRateLimited),
      safetyToxicityScore,
    };
  }

  async recommendTravelHighlights(params: {
    contextText: string;
    profile: UserProfileSnapshot;
    preferredLang: string;
    promptRequested: PromptRecord;
    alternativePrompts: PromptRecord[];
    isAuthenticated: boolean;
    conversationHistory?: string[];
  }): Promise<AiRecommendationResult | null> {
    const res = await this.gemini.recommendTravelHighlights(
      params.contextText,
      params.profile,
      params.preferredLang,
      params.promptRequested,
      params.alternativePrompts,
      params.isAuthenticated,
      params.conversationHistory ?? [],
    );

    return (res as AiRecommendationResult) ?? null;
  }
}
