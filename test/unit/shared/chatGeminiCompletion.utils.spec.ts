import { HarmCategory, HarmProbability, ThinkingLevel } from '@google/genai';
import { ConfigService } from '@nestjs/config';
import { I18nService } from 'nestjs-i18n';
import { ChatGeminiCompletionUtils } from '@/Shared/Infrastructure/Common/Gemini/Utils/ChatGeminiCompletion.utils';

const mockGenerateContent = jest.fn();

jest.mock('@google/genai', () => {
  const actual = jest.requireActual('@google/genai');
  return {
    ...actual,
    GoogleGenAI: jest.fn().mockImplementation(() => ({
      models: {
        generateContent: mockGenerateContent,
      },
    })),
  };
});

describe('ChatGeminiCompletionUtils', () => {
  const mockI18n = {
    t: jest.fn((key: string) => key),
  } as unknown as I18nService;

  const createConfig = (values: Record<string, string>) =>
    ({
      get: jest.fn((key: string) => values[key]),
    }) as unknown as ConfigService;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses gemini-3.5-flash-lite with ThinkingLevel.MINIMAL, maxOutputTokens and JSON mode', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: '```json\n{"value":"Hola desde Lima","actions":["EXPLORE"]}\n```',
      candidates: [
        {
          safetyRatings: [
            {
              category: HarmCategory.HARM_CATEGORY_HARASSMENT,
              probability: HarmProbability.NEGLIGIBLE,
            },
          ],
        },
      ],
    });

    const utils = new ChatGeminiCompletionUtils(
      mockI18n,
      createConfig({
        GEMINI_API_KEY: 'test-key',
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
        GEMINI_MAX_OUTPUT_TOKENS: '650',
      }),
    );

    const res = await utils.geminiChatCompletionWithMeta(
      [{ role: 'user', parts: [{ text: 'Hola' }] }],
      'Eres guía en Lima',
      { expectJson: true },
    );

    expect(mockGenerateContent).toHaveBeenCalledWith({
      model: 'gemini-3.5-flash-lite',
      contents: [{ role: 'user', parts: [{ text: 'Hola' }] }],
      config: expect.objectContaining({
        systemInstruction: 'Eres guía en Lima',
        maxOutputTokens: 650,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        responseMimeType: 'application/json',
      }),
    });

    expect(res.isError).toBe(false);
    expect(res.modelUsed).toBe('gemini-3.5-flash-lite');
    expect(res.content).toEqual({
      value: 'Hola desde Lima',
      actions: ['EXPLORE'],
    });
    expect(res.safetyRatings).toHaveLength(1);
  });

  it('uses thinkingBudget=0 when configured with a gemini-2.5 model', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: '{"value":"ok","actions":[]}',
    });

    const utils = new ChatGeminiCompletionUtils(
      mockI18n,
      createConfig({
        GEMINI_API_KEY: 'test-key',
        GEMINI_MODEL: 'gemini-2.5-flash-lite',
      }),
    );

    await utils.geminiChatCompletionWithMeta([
      { role: 'user', parts: [{ text: 'Hola' }] },
    ]);

    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-2.5-flash-lite',
        config: expect.objectContaining({
          thinkingConfig: { thinkingBudget: 0 },
        }),
      }),
    );
  });

  it('returns dedicated i18n message on 429 Free Tier rate limit', async () => {
    mockGenerateContent.mockRejectedValueOnce({
      status: 429,
      message: 'RESOURCE_EXHAUSTED: Quota exceeded',
    });

    const utils = new ChatGeminiCompletionUtils(
      mockI18n,
      createConfig({ GEMINI_API_KEY: 'test-key' }),
    );

    const res = await utils.geminiChatCompletionWithMeta([
      { role: 'user', parts: [{ text: 'Hola' }] },
    ]);

    expect(res.isError).toBe(true);
    expect(res.isRateLimited).toBe(true);
    expect(res.content).toBe('message.ai_rate_limit_exceeded');
  });

  it('returns error message gracefully when GEMINI_API_KEY is missing', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const utils = new ChatGeminiCompletionUtils(mockI18n, createConfig({}));
      const res = await utils.geminiChatCompletionWithMeta([
        { role: 'user', parts: [{ text: 'Hola' }] },
      ]);

      expect(res.isError).toBe(true);
      expect(res.content).toBe('message.error_when_returning_ai_result');
      expect(mockGenerateContent).not.toHaveBeenCalled();
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('sends system prompt as systemInstruction in geminiClassicPrompt with recommendations token budget', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: '{"value":"Listo","recommendations":[]}',
    });

    const utils = new ChatGeminiCompletionUtils(
      mockI18n,
      createConfig({
        GEMINI_API_KEY: 'test-key',
        GEMINI_RECOMMENDATIONS_MAX_OUTPUT_TOKENS: '1100',
      }),
    );

    const content = await utils.geminiClassicPrompt(
      'Instrucción de sistema',
      'Prompt de usuario',
    );

    expect(mockGenerateContent).toHaveBeenCalledWith({
      model: 'gemini-3.5-flash-lite',
      contents: [{ role: 'user', parts: [{ text: 'Prompt de usuario' }] }],
      config: expect.objectContaining({
        systemInstruction: 'Instrucción de sistema',
        maxOutputTokens: 1100,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        responseMimeType: 'application/json',
      }),
    });
    expect(content).toEqual({ value: 'Listo', recommendations: [] });
  });

  it('retries once on 503 UNAVAILABLE and succeeds on primary model', async () => {
    mockGenerateContent
      .mockRejectedValueOnce({
        status: 503,
        message: 'UNAVAILABLE: high demand',
      })
      .mockResolvedValueOnce({
        text: '{"value":"Recuperado","actions":[]}',
      });

    const utils = new ChatGeminiCompletionUtils(
      mockI18n,
      createConfig({
        GEMINI_API_KEY: 'test-key',
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
        GEMINI_RETRY_DELAY_MS: '0',
      }),
    );

    const res = await utils.geminiChatCompletionWithMeta([
      { role: 'user', parts: [{ text: 'Recomienda' }] },
    ]);

    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(res.isError).toBe(false);
    expect(res.modelUsed).toBe('gemini-3.5-flash-lite');
    expect(res.content).toEqual({ value: 'Recuperado', actions: [] });
  });

  it('falls back through cascade (gemini-3.1-flash-lite -> gemini-flash-lite-latest) on 503 and 404', async () => {
    mockGenerateContent
      .mockRejectedValueOnce({
        status: 503,
        message: 'This model is currently experiencing high demand.',
      })
      .mockRejectedValueOnce({
        status: 503,
        message: 'UNAVAILABLE',
      })
      .mockRejectedValueOnce({
        status: 404,
        message: 'NOT_FOUND',
      })
      .mockResolvedValueOnce({
        text: '{"value":"Desde respaldo","recommendations":[]}',
      });

    const utils = new ChatGeminiCompletionUtils(
      mockI18n,
      createConfig({
        GEMINI_API_KEY: 'test-key',
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
        GEMINI_RETRY_DELAY_MS: '0',
      }),
    );

    const res = await utils.geminiChatCompletionWithMeta(
      [{ role: 'user', parts: [{ text: 'Recomienda' }] }],
      'Sistema',
      { expectJson: true },
    );

    expect(mockGenerateContent).toHaveBeenCalledTimes(4);
    expect(mockGenerateContent).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ model: 'gemini-3.1-flash-lite' }),
    );
    expect(mockGenerateContent).toHaveBeenNthCalledWith(
      4,
      expect.objectContaining({ model: 'gemini-flash-lite-latest' }),
    );
    expect(res.isError).toBe(false);
    expect(res.modelUsed).toBe('gemini-flash-lite-latest');
    expect(res.content).toEqual({
      value: 'Desde respaldo',
      recommendations: [],
    });
  });

  it('skips immediately to fallback model on timeout error', async () => {
    const timeoutErr = new Error('The operation was aborted due to timeout');
    timeoutErr.name = 'TimeoutError';

    mockGenerateContent
      .mockRejectedValueOnce(timeoutErr)
      .mockResolvedValueOnce({
        text: '{"value":"Rápido","actions":[]}',
      });

    const utils = new ChatGeminiCompletionUtils(
      mockI18n,
      createConfig({
        GEMINI_API_KEY: 'test-key',
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
        GEMINI_RETRY_DELAY_MS: '0',
      }),
    );

    const res = await utils.geminiChatCompletionWithMeta([
      { role: 'user', parts: [{ text: 'Hola' }] },
    ]);

    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(res.isError).toBe(false);
    expect(res.modelUsed).toBe('gemini-3.1-flash-lite');
    expect(res.content).toEqual({ value: 'Rápido', actions: [] });
  });
});
