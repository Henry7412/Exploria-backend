export type DomainErrorKind =
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'UNAVAILABLE';

/**
 * Error de negocio, independiente de HTTP. Un filtro de la capa de
 * presentación lo traduce a la respuesta correspondiente.
 * `messageKey` es una clave i18n (ej. 'validation.package_not_found').
 */
export abstract class DomainError extends Error {
  protected constructor(
    readonly kind: DomainErrorKind,
    readonly messageKey: string,
  ) {
    super(messageKey);
    this.name = new.target.name;
  }
}
