import {
  ChatMessageRecord,
  UserProfileSnapshot,
} from '@/modules/chatbot/domain/chatTypes';
import { ChatModelsEnum } from '@/Shared/Infrastructure/Common/Enum/ChatModels.enum';
import { ProfessionalViewEnum } from '@/Shared/Infrastructure/Common/Enum/ProfessionalView.enum';
import { VoiceToneEnum } from '@/Shared/Infrastructure/Common/Enum/VoiceTone.enum';

export const VOICE_TONE_LABELS_ES: Record<VoiceToneEnum, string> = {
  [VoiceToneEnum.NEUTRAL]: 'Neutral',
  [VoiceToneEnum.FRIENDLY]: 'Amigable',
  [VoiceToneEnum.HUMOROUS]: 'Divertido',
  [VoiceToneEnum.ENTHUSIASTIC]: 'Entusiasta',
  [VoiceToneEnum.SERIOUS]: 'Serio',
  [VoiceToneEnum.CASUAL]: 'Casual',
};

export const PERSPECTIVE_LABELS_ES: Record<ProfessionalViewEnum, string> = {
  [ProfessionalViewEnum.LOCAL_GUIDE]: 'Guía local',
  [ProfessionalViewEnum.SCIENTIST]: 'Científico',
  [ProfessionalViewEnum.FOOD_CRITIC]: 'Gastronómico',
  [ProfessionalViewEnum.HISTORIAN]: 'Histórico / cultural',
  [ProfessionalViewEnum.ENVIRONMENTALIST]: 'Ambientalista',
  [ProfessionalViewEnum.RELIGIOUS_SCHOLAR]: 'Religioso',
  [ProfessionalViewEnum.TRAVEL_BLOGGER]: 'Aventura / viajero',
};

export function resolveChatModelEnum(
  modelName: string | undefined,
  defaultModel: string,
): ChatModelsEnum {
  const normalized = (
    modelName ||
    defaultModel ||
    'gemini-3.5-flash-lite'
  ).trim();
  const enumValues = Object.values(ChatModelsEnum) as string[];
  return enumValues.includes(normalized)
    ? (normalized as ChatModelsEnum)
    : ChatModelsEnum.GEMINI_3_5_FLASH_LITE;
}

export function buildPreferencesPromptSection(
  profile: Partial<UserProfileSnapshot> | null | undefined,
): string {
  if (!profile) return '';

  const lines: string[] = [];

  if (profile.name?.trim()) lines.push(`- Nombre: ${profile.name.trim()}`);
  if (profile.jobTitle?.trim())
    lines.push(`- Profesión / Rol: ${profile.jobTitle.trim()}`);
  if (profile.favoriteFoods?.trim())
    lines.push(`- Comidas favoritas: ${profile.favoriteFoods.trim()}`);
  if (profile.medicalConsiderations?.trim())
    lines.push(
      `- Consideraciones médicas / restricciones (RESPÉTALAS SIEMPRE): ${profile.medicalConsiderations.trim()}`,
    );
  if (profile.funFact?.trim())
    lines.push(`- Dato curioso / gusto personal: ${profile.funFact.trim()}`);

  const tones = (profile.voiceTones ?? [])
    .map((t) => VOICE_TONE_LABELS_ES[t] ?? String(t))
    .filter(Boolean);
  if (tones.length > 0) {
    lines.push(`- Tono de voz preferido: ${tones.join(', ')}`);
  }

  const perspectives = (profile.perspectives ?? [])
    .map((p) => PERSPECTIVE_LABELS_ES[p] ?? String(p))
    .filter(Boolean);
  if (perspectives.length > 0) {
    lines.push(`- Perspectiva / enfoque deseado: ${perspectives.join(', ')}`);
  }

  if (lines.length === 0) return '';

  return [
    '### Preferencias del usuario (aplícalas en tu respuesta):',
    ...lines,
    '- Adapta tu estilo de redacción al tono de voz y perspectiva indicados, y ten presentes sus comidas favoritas y consideraciones médicas cuando recomiendes lugares o platos.',
  ].join('\n');
}

export const LANGUAGE_PROMPT_NAMES: Record<'es' | 'en' | 'pt' | 'fr', string> =
  {
    es: 'español',
    en: 'English (inglés)',
    pt: 'Português (portugués)',
    fr: 'Français (francés)',
  };

export function getDefaultImagePrompt(
  lang: 'es' | 'en' | 'pt' | 'fr',
  isMultiple: boolean,
): string {
  if (lang === 'en') {
    return isMultiple
      ? 'Analyze these images (places, dishes, or tourist sights in Lima), relate them, and provide helpful information and recommendations in English.'
      : 'Identify this place, dish, or tourist sight in Lima and provide helpful information and related recommendations in English.';
  }
  if (lang === 'pt') {
    return isMultiple
      ? 'Analise estas imagens (lugares, pratos ou pontos turísticos em Lima), relacione-as e ofereça informações úteis e recomendações em português.'
      : 'Identifique este lugar, prato ou ponto turístico em Lima e ofereça informações úteis e recomendações relacionadas em português.';
  }
  if (lang === 'fr') {
    return isMultiple
      ? 'Analysez ces images (lieux, plats ou sites touristiques à Lima), mettez-les en relation et fournissez des informations utiles et des recommandations en français.'
      : 'Identifiez ce lieu, plat ou site touristique à Lima et fournissez des informations utiles et des recommandations associées en français.';
  }
  return isMultiple
    ? 'Analiza estas imágenes (lugares, platos o elementos turísticos en Lima), compáralas o relaciónalas y ofrece información útil y recomendaciones.'
    : 'Identifica este lugar, plato o elemento turístico en Lima y ofrece información útil y recomendaciones relacionadas.';
}

export function buildChatSystemPrompt(params: {
  isWhatsApp: boolean;
  alternativesSection: string;
  ragContext: string;
  hasHistory?: boolean;
  preferencesSection?: string;
  lang?: 'es' | 'en' | 'pt' | 'fr';
}): string {
  const targetLang = params.lang ?? 'es';
  const targetLangLabel = LANGUAGE_PROMPT_NAMES[targetLang] ?? 'español';

  const continuityRule = params.hasHistory
    ? 'La conversación YA está en curso: NO vuelvas a saludar (prohibido iniciar con "Hola", "Hello", "Olá", "Bonjour", etc.) ni a presentarte otra vez. Responde directo continuando el hilo actual y evita repetir lugares ya recomendados.'
    : 'Responde directo y amable; solo saluda brevemente si el usuario te saludó primero.';

  const prefsBlock = params.preferencesSection
    ? `\n\n${params.preferencesSection}\n`
    : '';

  if (params.isWhatsApp) {
    return `
Eres un experto en turismo en Lima. Responde SIEMPRE en ${targetLangLabel}.
Devuelve SOLO TEXTO PLANO (sin JSON, sin markdown).
No uses asteriscos (*), ni títulos con #, ni backticks.
Sé claro, natural y útil.
${continuityRule}${prefsBlock}
Máximo 6-8 líneas. Si listás, usa viñetas con "-" (guion).
`.trim();
  }

  return `
Eres un experto en turismo en Lima. Responde SIEMPRE en ${targetLangLabel} de forma clara, natural y útil (todo el texto dentro de "value" debe estar en ${targetLangLabel}).

La respuesta debe ser un JSON válido, sin texto adicional fuera del JSON.
El JSON debe tener siempre las claves "value" y "actions".
"value" es un string en ${targetLangLabel} con la respuesta a la conversación actual.
"actions" es un arreglo (array) de strings con códigos exactos de acciones o preguntas de seguimiento (de la lista de sugerencias).
Si no hay acciones, "actions" debe ser un arreglo vacío ([]).

IMPORTANTE:
Ten en cuenta que esta respuesta forma parte de una conversación y que recibes el hilo completo.
${continuityRule}${prefsBlock}
${params.alternativesSection ? `### Sugerencias (devuelve solo los códigos exactos en "actions"):\n${params.alternativesSection}\n` : ''}

Ejemplo:
{ "value": "Aquí está la información que solicitaste.", "actions": ["DESTINY_FIND_BEST_VIEWS"] }

${params.ragContext}

Responde SOLO con ese JSON.
`.trim();
}

export function summarizeMessageForHistory(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value !== 'object') return '';

  const obj = value as Record<string, unknown>;
  const baseText =
    typeof obj.value === 'string'
      ? obj.value.trim()
      : typeof obj.text === 'string'
        ? obj.text.trim()
        : '';

  const recNames = Array.isArray(obj.recommendations)
    ? obj.recommendations
        .map((r) =>
          r &&
          typeof r === 'object' &&
          typeof (r as { name?: unknown }).name === 'string'
            ? (r as { name: string }).name.trim()
            : '',
        )
        .filter(Boolean)
    : [];

  const suffix = recNames.length
    ? ` [Recomendados: ${recNames.join(', ')}]`
    : '';

  return `${baseText}${suffix}`.trim();
}

export function formatConversationHistory(
  messages: ChatMessageRecord[],
): string[] {
  const lines: string[] = [];

  for (const msg of messages) {
    if (msg.role === 'system') continue;
    const summary = summarizeMessageForHistory(msg.value);
    if (!summary) continue;

    const speaker = msg.role === 'user' ? 'Usuario' : 'Asistente';
    const clipped =
      summary.length > 360 ? `${summary.slice(0, 360).trim()}…` : summary;
    lines.push(`${speaker}: ${clipped}`);
  }

  return lines;
}

export function hasUserPreferences(
  profile: UserProfileSnapshot | null | undefined,
): boolean {
  if (!profile) return false;

  return Boolean(
    (profile.jobTitle ?? '').trim() ||
    (profile.favoriteFoods ?? '').trim() ||
    (profile.medicalConsiderations ?? '').trim() ||
    (profile.funFact ?? '').trim() ||
    (Array.isArray(profile.perspectives) && profile.perspectives.length > 0) ||
    (Array.isArray(profile.voiceTones) && profile.voiceTones.length > 0),
  );
}
