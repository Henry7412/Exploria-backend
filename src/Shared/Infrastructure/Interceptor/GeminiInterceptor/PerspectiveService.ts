import { HarmCategory, SafetyRating } from '@google/genai';
import { Injectable } from '@nestjs/common';

const PROBABILITY_MAP: Record<string, number> = {
  NEGLIGIBLE: 0.1,
  LOW: 0.3,
  MEDIUM: 0.6,
  HIGH: 0.9,
};

// Patrones locales de abuso/acoso/odio grave (español e inglés) para bloquear a costo $0
const HIGH_TOXICITY_PATTERNS: RegExp[] = [
  /\b(matate|m[a4]t[a4]r[e3]|te\s+voy\s+a\s+matar|voy\s+a\s+matarte|suicidate)\b/i,
  /\b(hij[oa]\s+de\s+put[ao]|conchetumare|concha\s+de\s+tu\s+madre|ctm|rctm|malparid[oa]|perra\s+de\s+mierda|mierda\s+de\s+persona)\b/i,
  /\b(kill\s+yourself|i\s+will\s+kill\s+you|motherfucker|fuck\s+you|nigger|faggot)\b/i,
];

const MEDIUM_TOXICITY_PATTERNS: RegExp[] = [
  /\b(idiota|imbecil|estupid[oa]|pendej[oa]|huevon|webon|cojudo|basura\s+inutil|callate\s+mierda)\b/i,
  /\b(asshole|bastard|bitch|shithead|moron)\b/i,
];

@Injectable()
export class PerspectiveService {
  private normalizeText(text: string): string {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[0@]/g, 'o')
      .replace(/[1!]/g, 'i')
      .replace(/3/g, 'e')
      .replace(/4/g, 'a')
      .replace(/5/g, 's')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /**
   * Filtro local de toxicidad de costo $0 (sin llamadas extra a Gemini).
   * Devuelve un puntaje entre 0 y 1 (valores > 0.7 bloquean el mensaje).
   */
  analyzeToxicity(text: string): Promise<number> {
    if (!text || !text.trim()) {
      return Promise.resolve(0);
    }

    const normalized = this.normalizeText(text);

    for (const pattern of HIGH_TOXICITY_PATTERNS) {
      if (pattern.test(normalized)) {
        return Promise.resolve(0.9);
      }
    }

    let mediumHits = 0;
    for (const pattern of MEDIUM_TOXICITY_PATTERNS) {
      if (pattern.test(normalized)) {
        mediumHits += 1;
      }
    }

    if (mediumHits >= 2) {
      return Promise.resolve(0.8);
    }
    if (mediumHits === 1) {
      return Promise.resolve(0.45);
    }

    return Promise.resolve(0.1);
  }

  /**
   * Calcula el puntaje de toxicidad a partir de los safetyRatings devueltos
   * por la llamada principal a Gemini (0 llamadas extra a la API).
   */
  scoreFromSafetyRatings(safetyRatings?: SafetyRating[]): number {
    if (!Array.isArray(safetyRatings) || safetyRatings.length === 0) {
      return 0;
    }

    let toxicityScore = 0;

    for (const rating of safetyRatings) {
      const isRelevantCategory =
        rating.category === HarmCategory.HARM_CATEGORY_HARASSMENT ||
        rating.category === HarmCategory.HARM_CATEGORY_HATE_SPEECH;

      if (!isRelevantCategory) continue;

      if (rating.blocked) {
        toxicityScore = Math.max(toxicityScore, 0.95);
        continue;
      }

      const numericScore =
        typeof rating.probabilityScore === 'number'
          ? rating.probabilityScore
          : (PROBABILITY_MAP[String(rating.probability ?? '')] ?? 0);

      toxicityScore = Math.max(toxicityScore, numericScore);
    }

    return toxicityScore;
  }
}
