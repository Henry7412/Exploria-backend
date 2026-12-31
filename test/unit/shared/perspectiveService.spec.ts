import { HarmCategory, HarmProbability } from '@google/genai';
import { PerspectiveService } from '@/Shared/Infrastructure/Interceptor/GeminiInterceptor/PerspectiveService';

describe('PerspectiveService', () => {
  let service: PerspectiveService;

  beforeEach(() => {
    service = new PerspectiveService();
  });

  it('returns 0 for empty or whitespace text', async () => {
    expect(await service.analyzeToxicity('')).toBe(0);
    expect(await service.analyzeToxicity('   ')).toBe(0);
  });

  it('returns low toxicity for normal tourism questions', async () => {
    const score = await service.analyzeToxicity(
      '¿Qué lugares recomiendas visitar en Miraflores y Barranco?',
    );
    expect(score).toBeLessThan(0.7);
  });

  it('returns high toxicity (> 0.7) locally for severe abuse without calling Gemini', async () => {
    const score = await service.analyzeToxicity('eres un hijo de puta');
    expect(score).toBeGreaterThan(0.7);
  });

  it('detects obfuscated / leet-speak severe threats', async () => {
    const score = await service.analyzeToxicity('m4t4te ahora');
    expect(score).toBeGreaterThan(0.7);
  });

  it('maps Gemini safetyRatings for harassment and hate speech', () => {
    expect(service.scoreFromSafetyRatings([])).toBe(0);

    const highScore = service.scoreFromSafetyRatings([
      {
        category: HarmCategory.HARM_CATEGORY_HARASSMENT,
        probability: HarmProbability.HIGH,
      },
    ]);
    expect(highScore).toBe(0.9);

    const blockedScore = service.scoreFromSafetyRatings([
      {
        category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        blocked: true,
      },
    ]);
    expect(blockedScore).toBe(0.95);
  });
});
