import { I18nContext, I18nService } from 'nestjs-i18n';

export type SupportedLocale = 'es' | 'en' | 'pt' | 'fr';

export function normalizeLocale(raw?: string | null): SupportedLocale {
  const lower = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (lower.startsWith('en')) return 'en';
  if (lower.startsWith('pt')) return 'pt';
  if (lower.startsWith('fr')) return 'fr';
  return 'es';
}

export function getCurrentLocale(
  fallback: SupportedLocale = 'es',
): SupportedLocale {
  try {
    const lang = I18nContext.current()?.lang;
    return lang ? normalizeLocale(lang) : fallback;
  } catch {
    return fallback;
  }
}

export const messageI18n = (
  i18n: I18nService,
  messageKey: string,
  args: object = {},
): string => {
  const lang = getCurrentLocale();
  return i18n.t(messageKey, {
    lang,
    args,
  });
};
