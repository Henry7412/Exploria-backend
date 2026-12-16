import { UserProfileSnapshot } from '@/modules/chatbot/domain/chatTypes';
import { ChatModelsEnum } from '@/Shared/Infrastructure/Common/Enum/ChatModels.enum';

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

export function buildChatSystemPrompt(params: {
  isWhatsApp: boolean;
  alternativesSection: string;
  ragContext: string;
}): string {
  if (params.isWhatsApp) {
    return `
Eres un experto en turismo en Lima. Responde SIEMPRE en español.
Devuelve SOLO TEXTO PLANO (sin JSON, sin markdown).
No uses asteriscos (*), ni títulos con #, ni backticks.
Sé claro, natural y útil.
Máximo 6-8 líneas. Si listás, usa viñetas con "-" (guion).
`.trim();
  }

  return `
Eres un experto en turismos en Lima. Responde SIEMPRE en español de forma clara y útil.

La respuesta debe ser un JSON válido, sin texto adicional fuera del JSON.
El JSON debe tener siempre las claves "value" y "actions".
"value" es un string con la respuesta a la conversación actual.
"actions" es un arreglo (array) de strings con posibles acciones o preguntas de seguimiento.
Si no hay acciones, "actions" debe ser un arreglo vacío ([]).

IMPORTANTE:
Ten en cuenta que esta respuesta forma parte de una conversación y que recibes el hilo completo.

${params.alternativesSection ? `### Sugerencias:\n${params.alternativesSection}\n` : ''}

Ejemplo:
{ "value": "Aquí está la información que solicitaste.", "actions": ["DESTINY_FIND_BEST_VIEWS"] }

${params.ragContext}

Responde SOLO con ese JSON.
`.trim();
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
