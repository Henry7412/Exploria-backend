import { GoogleGenAI, SafetyRating, ThinkingLevel } from '@google/genai';
import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { I18nService } from 'nestjs-i18n';
import { Logger } from '@/Shared/Infrastructure/Logger/Logger';

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export type GeminiCompletionOptions = {
  maxOutputTokens?: number;
  expectJson?: boolean;
};

export type GeminiCompletionMetaResult = {
  content: any;
  safetyRatings: SafetyRating[];
  modelUsed: string;
  isError: boolean;
  isRateLimited?: boolean;
};

export function messageToText(value: any): string {
  if (value == null) return '';

  if (typeof value === 'string') return value;

  if (typeof value === 'object') {
    if (typeof value.value === 'string') return value.value;

    if (typeof value.text === 'string') return value.text;

    try {
      return JSON.stringify(value);
    } catch {
      return '';
    }
  }

  return String(value);
}

export function toGeminiMsgFromDb(
  msg: any,
): { role: 'user' | 'model'; parts: GeminiPart[] } | null {
  const role: 'user' | 'model' = msg.role === 'user' ? 'user' : 'model';

  const text = messageToText(msg.value).trim();
  if (!text) return null;

  return {
    role,
    parts: [{ text }],
  };
}

@Injectable()
export class ChatGeminiCompletionUtils {
  private readonly client: GoogleGenAI | null;
  private readonly logger = new Logger();

  constructor(
    private readonly i18n: I18nService,
    @Optional() private readonly configService?: ConfigService,
  ) {
    const apiKey = this.getEnv('GEMINI_API_KEY', '').trim();
    if (!apiKey) {
      this.logger.warnMessage(
        'GEMINI_API_KEY no está configurada. Las llamadas al chatbot con Gemini fallarán hasta configurarla.',
        'Gemini',
      );
      this.client = null;
    } else {
      this.client = new GoogleGenAI({ apiKey });
    }
  }

  private getEnv(key: string, fallback: string): string {
    const fromConfig = this.configService?.get<string>(key);
    if (fromConfig !== undefined && fromConfig !== null && fromConfig !== '') {
      return String(fromConfig);
    }
    const fromProcess = process.env[key];
    if (
      fromProcess !== undefined &&
      fromProcess !== null &&
      fromProcess !== ''
    ) {
      return fromProcess;
    }
    return fallback;
  }

  private getPositiveIntEnv(key: string, fallback: number): number {
    const raw = Number(this.getEnv(key, String(fallback)));
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : fallback;
  }

  private isRateLimitError(error: any): boolean {
    const status = error?.status ?? error?.code ?? error?.error?.code;
    if (status === 429 || status === '429') return true;
    const message = String(error?.message ?? '');
    return (
      message.includes('429') ||
      message.includes('RESOURCE_EXHAUSTED') ||
      message.toLowerCase().includes('quota')
    );
  }

  private cleanGeminiJson(str: string): string {
    if (!str) return '';
    str = str.replace(/```json|```/g, '').trim();
    if (str.startsWith('"') && str.endsWith('"')) {
      str = str.slice(1, -1).replace(/\\"/g, '"');
    }
    return str.trim();
  }

  private buildThinkingConfig(modelName: string) {
    if (modelName.startsWith('gemini-2.5')) {
      return { thinkingBudget: 0 };
    }
    return { thinkingLevel: ThinkingLevel.MINIMAL };
  }

  async geminiChatCompletionWithMeta(
    contents: Array<{ role: string; parts: GeminiPart[] }>,
    systemPrompt?: string,
    options?: GeminiCompletionOptions,
  ): Promise<GeminiCompletionMetaResult> {
    const modelName = this.getEnv('GEMINI_MODEL', 'gemini-3.5-flash-lite');

    if (!this.client) {
      this.logger.errorMessage(
        'Error con Gemini Completion API: GEMINI_API_KEY no configurada',
        undefined,
        'Gemini',
      );
      return {
        content: this.i18n.t('message.error_when_returning_ai_result'),
        safetyRatings: [],
        modelUsed: modelName,
        isError: true,
      };
    }

    const defaultMaxTokens = this.getPositiveIntEnv(
      'GEMINI_MAX_OUTPUT_TOKENS',
      700,
    );
    const maxOutputTokens = options?.maxOutputTokens ?? defaultMaxTokens;

    try {
      const result = await this.client.models.generateContent({
        model: modelName,
        contents,
        config: {
          ...(systemPrompt ? { systemInstruction: systemPrompt.trim() } : {}),
          maxOutputTokens,
          thinkingConfig: this.buildThinkingConfig(modelName),
          ...(options?.expectJson
            ? { responseMimeType: 'application/json' }
            : {}),
        },
      });

      const safetyRatings: SafetyRating[] = [
        ...(result.promptFeedback?.safetyRatings ?? []),
        ...(result.candidates?.[0]?.safetyRatings ?? []),
      ];

      const geminiResponseText =
        result.text ?? result.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

      const cleaned = this.cleanGeminiJson(geminiResponseText);

      let content: any = cleaned;
      try {
        let parsed = JSON.parse(cleaned);
        if (typeof parsed === 'string') parsed = JSON.parse(parsed);
        content = parsed;
      } catch {
        content = cleaned;
      }

      return {
        content,
        safetyRatings,
        modelUsed: modelName,
        isError: false,
      };
    } catch (error: any) {
      if (this.isRateLimitError(error)) {
        this.logger.warnMessage(
          `Gemini Free Tier rate limit alcanzado (429 / RESOURCE_EXHAUSTED) [model=${modelName}]: ${error?.message ?? 'sin detalle'}`,
          'Gemini',
        );
        return {
          content: this.i18n.t('message.ai_rate_limit_exceeded'),
          safetyRatings: [],
          modelUsed: modelName,
          isError: true,
          isRateLimited: true,
        };
      }

      this.logger.errorMessage(
        `Error con Gemini Completion API [model=${modelName}]: ${error?.message ?? 'sin detalle'}`,
        undefined,
        'Gemini',
      );

      return {
        content: this.i18n.t('message.error_when_returning_ai_result'),
        safetyRatings: [],
        modelUsed: modelName,
        isError: true,
      };
    }
  }

  async geminiChatCompletion(
    contents: Array<{ role: string; parts: GeminiPart[] }>,
    systemPrompt?: string,
    options?: GeminiCompletionOptions,
  ): Promise<any> {
    const res = await this.geminiChatCompletionWithMeta(
      contents,
      systemPrompt,
      options,
    );
    return res.content;
  }

  async geminiClassicPrompt(system: string, user: string): Promise<any> {
    const maxOutputTokens = this.getPositiveIntEnv(
      'GEMINI_RECOMMENDATIONS_MAX_OUTPUT_TOKENS',
      1200,
    );
    const contents = [{ role: 'user', parts: [{ text: user.trim() }] }];
    return this.geminiChatCompletion(contents, system, {
      maxOutputTokens,
      expectJson: true,
    });
  }

  get rawClient() {
    return this.client;
  }
}
