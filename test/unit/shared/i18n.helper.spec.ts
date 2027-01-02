import { I18nService } from 'nestjs-i18n';

import {
  getCurrentLocale,
  messageI18n,
  normalizeLocale,
} from '@/Shared/Infrastructure/Helper/I18n.helper';

describe('I18n.helper', () => {
  it('normaliza códigos de idioma simples y regionales (es/en/pt/fr)', () => {
    expect(normalizeLocale('es-PE')).toBe('es');
    expect(normalizeLocale('en-US')).toBe('en');
    expect(normalizeLocale('pt_BR')).toBe('pt');
    expect(normalizeLocale('FR-CA')).toBe('fr');
  });

  it('usa el fallback por defecto cuando el idioma no está soportado', () => {
    expect(normalizeLocale('de-DE')).toBe('es');
    expect(normalizeLocale('')).toBe('es');
    expect(normalizeLocale(null)).toBe('es');
    expect(normalizeLocale(undefined)).toBe('es');
  });

  it('getCurrentLocale devuelve es fuera de contexto HTTP sin lanzar error', () => {
    expect(getCurrentLocale()).toBe('es');
  });

  it('messageI18n traduce sin romper fuera de contexto HTTP', () => {
    const tSpy = jest.fn().mockReturnValue('OK traducido');
    const mockI18n = { t: tSpy } as unknown as I18nService;

    const result = messageI18n(mockI18n, 'message.found');
    expect(result).toBe('OK traducido');
    expect(tSpy).toHaveBeenCalledWith('message.found', {
      lang: 'es',
      args: {},
    });
  });
});
