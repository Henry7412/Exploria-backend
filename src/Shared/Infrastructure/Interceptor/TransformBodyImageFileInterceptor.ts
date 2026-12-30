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

export interface ProcessedImageFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  bufferBase64: string;
}

@Injectable()
export class TransformBodyImageFileInterceptor<T> implements NestInterceptor {
  private readonly maxBytes = 5 * 1024 * 1024; // 5MB por imagen
  private readonly maxFiles = 5;
  private readonly allowedMimeTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
  ];

  constructor(private readonly dto: ClassConstructor<T>) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest<any>();
    const { body } = request;

    const incomingFiles = extractFiles(body || {});

    const dtoInstance = plainToInstance(this.dto, extractFields(body || {}));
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

    if (incomingFiles.length === 0) {
      request.body = dtoInstance;
      request.file = null;
      request.files = [];
      return next.handle().pipe(catchError((err) => throwError(() => err)));
    }

    if (incomingFiles.length > this.maxFiles) {
      return throwError(
        () =>
          new BadRequestException(
            `Puedes adjuntar hasta ${this.maxFiles} imágenes por mensaje.`,
          ),
      );
    }

    const processedFiles: ProcessedImageFile[] = [];

    for (const incomingFile of incomingFiles) {
      const { mimetype, fieldname, filename, encoding } = incomingFile;

      if (!this.allowedMimeTypes.includes(String(mimetype || ''))) {
        return throwError(
          () =>
            new BadRequestException(
              `Formato de imagen no permitido (${mimetype}). Usa JPG, PNG o WEBP.`,
            ),
        );
      }

      if (typeof incomingFile.toBuffer !== 'function') {
        return throwError(
          () => new BadRequestException('Archivo de imagen inválido.'),
        );
      }

      try {
        const buff: Buffer = await incomingFile.toBuffer();

        if (buff.length > this.maxBytes) {
          return throwError(
            () =>
              new BadRequestException(
                `La imagen supera el tamaño máximo permitido (${Math.floor(this.maxBytes / (1024 * 1024))} MB).`,
              ),
          );
        }

        processedFiles.push({
          fieldname,
          originalname: filename,
          encoding,
          mimetype,
          size: buff.length,
          bufferBase64: buff.toString('base64'),
        });
      } catch {
        return throwError(
          () =>
            new BadRequestException('No se pudo procesar la imagen subida.'),
        );
      }
    }

    request.files = processedFiles;
    request.file = processedFiles[0] ?? null;
    request.body = dtoInstance;
    return next.handle().pipe(catchError((err) => throwError(() => err)));
  }
}

function isMultipartFile(item: any): boolean {
  return Boolean(
    item &&
    typeof item === 'object' &&
    (item.type === 'file' || typeof item.toBuffer === 'function'),
  );
}

function extractFiles(input: Record<string, any>): any[] {
  const collected: any[] = [];
  for (const key of ['file', 'files']) {
    const raw = input?.[key];
    if (!raw) continue;
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (isMultipartFile(item)) collected.push(item);
      }
    } else if (isMultipartFile(raw)) {
      collected.push(raw);
    }
  }
  return collected;
}

function extractFields(input: Record<string, any>): Record<string, any> {
  return Object.fromEntries(
    Object.entries(input)
      .filter(([, item]) => item?.type === 'field')
      .map(([, item]) => [item.fieldname, item.value]),
  );
}
