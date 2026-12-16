import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { I18nContext, I18nService } from 'nestjs-i18n';

import {
  DomainError,
  DomainErrorKind,
} from '@/Shared/Domain/Errors/domain.error';

const HTTP_BY_KIND: Record<DomainErrorKind, { status: number; error: string }> =
  {
    NOT_FOUND: { status: HttpStatus.NOT_FOUND, error: 'Not Found' },
    VALIDATION: { status: HttpStatus.BAD_REQUEST, error: 'Bad Request' },
    UNAUTHORIZED: { status: HttpStatus.UNAUTHORIZED, error: 'Unauthorized' },
    FORBIDDEN: { status: HttpStatus.FORBIDDEN, error: 'Forbidden' },
    CONFLICT: { status: HttpStatus.CONFLICT, error: 'Conflict' },
    UNAVAILABLE: {
      status: HttpStatus.SERVICE_UNAVAILABLE,
      error: 'Service Unavailable',
    },
  };

/**
 * Traduce errores de dominio a la misma forma de respuesta que
 * `HttpAdapterAllExceptionFilter`: `{ message: string[], error: string }`.
 */
@Catch(DomainError)
export class DomainErrorFilter implements ExceptionFilter {
  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly i18n: I18nService,
  ) {}

  catch(exception: DomainError, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const { status, error } = HTTP_BY_KIND[exception.kind];

    const lang = I18nContext.current(host)?.lang ?? 'es';
    const message: string = this.i18n.t(exception.messageKey, { lang });

    httpAdapter.reply(
      host.switchToHttp().getResponse(),
      { message: [message], error },
      status,
    );
  }
}
