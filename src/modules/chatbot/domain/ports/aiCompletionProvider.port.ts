import {
  ChatMessageRecord,
  PromptRecord,
  UserProfileSnapshot,
} from '@/modules/chatbot/domain/chatTypes';

export const AI_COMPLETION_PROVIDER = Symbol('AI_COMPLETION_PROVIDER');

export interface InlineImageData {
  mimeType: string;
  base64Data: string;
}

export interface AiChatCompletionResult {
  content: unknown;
  modelUsed?: string;
  isError: boolean;
  isRateLimited: boolean;
  safetyToxicityScore: number;
}

export interface AiRecommendationResult {
  name?: string;
  value?: string;
  actions?: unknown[];
  recommendations?: Array<Record<string, unknown>>;
}

export interface AiCompletionProviderPort {
  analyzeToxicity(text: string): Promise<number>;
  completeChat(params: {
    history: ChatMessageRecord[];
    currentText: string;
    inlineImage?: InlineImageData | null;
    inlineImages?: InlineImageData[];
    systemPrompt: string;
    expectJson: boolean;
  }): Promise<AiChatCompletionResult>;
  recommendTravelHighlights(params: {
    contextText: string;
    profile: UserProfileSnapshot;
    preferredLang: string;
    promptRequested: PromptRecord;
    alternativePrompts: PromptRecord[];
    isAuthenticated: boolean;
    conversationHistory?: string[];
  }): Promise<AiRecommendationResult | null>;
}
