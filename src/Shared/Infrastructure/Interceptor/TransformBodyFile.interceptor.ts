import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Injectable()
export class TransformBodyFileInterceptor<T> implements NestInterceptor {
  constructor(private readonly dto: ClassConstructor<T>) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<any>();
    const { body } = request;

    let file: any = null;

    const incomingFile = body?.file;

    if (!incomingFile) {
      return throwError(
        () => new BadRequestException('Debes enviar un archivo de audio.'),
      );
    }

    const { mimetype, fieldname, filename, encoding } = incomingFile;
    const normalizedMimeType = String(mimetype || '')
      .split(';')[0]
      .trim()
      .toLowerCase();

    const allowedMimeTypes = [
      'audio/mpeg', // mp3
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/webm',
      'video/webm',
      'audio/ogg',
      'audio/opus',
      'application/ogg',
      'audio/mp4',
      'audio/m4a',
      'audio/x-m4a',
      'audio/aac',
    ];

    if (!allowedMimeTypes.includes(normalizedMimeType)) {
      return throwError(
        () =>
          new BadRequestException(
            `Formato de audio no permitido (${mimetype}).`,
          ),
      );
    }

    if (typeof incomingFile.toBuffer !== 'function') {
      return throwError(
        () => new BadRequestException('Archivo de audio inválido.'),
      );
    }

    try {
      const buff = await incomingFile.toBuffer();
      file = {
        fieldname,
        originalname: filename,
        encoding,
        mimetype: normalizedMimeType,
        buffer: buff,
        size: buff.length,
      };

      const MAX_BYTES = 10 * 1024 * 1024;
      if (file.size > MAX_BYTES) {
        return throwError(
          () =>
            new BadRequestException(
              'El archivo de audio supera el tamaño máximo permitido (10 MB).',
            ),
        );
      }
    } catch {
      return throwError(
        () =>
          new BadRequestException('No se pudo procesar el archivo de audio.'),
      );
    }

    const dtoInstance = plainToInstance(this.dto, {
      ...extractFields(body || {}),
      file,
    });

    const errors = await validate(dtoInstance as object);
    if (errors.length > 0) {
      const errorMessages = errors.flatMap((err) =>
        Object.values(err.constraints || {}),
      );
      return throwError(
        () =>
          new BadRequestException({
            message: errorMessages,
            error: 'Bad Request',
          }),
      );
    }

    request.body = dtoInstance;

    return next.handle().pipe(catchError((err) => throwError(() => err)));
  }
}

function extractFields(input: Record<string, any>): Record<string, any> {
  return Object.fromEntries(
    Object.entries(input)
      .filter(([, item]) => item?.type === 'field')
      .map(([, item]) => [item.fieldname, item.value]),
  );
}
