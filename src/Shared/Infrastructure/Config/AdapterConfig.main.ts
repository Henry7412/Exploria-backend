import { constants } from 'zlib';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

import compress from '@fastify/compress';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';

import { HttpAdapterAllExceptionFilter } from '@/Shared/Infrastructure/ExceptionFilter/HttpAdapterAll.ExceptionFilter';
import { ResponseInterceptor } from '@/Shared/Infrastructure/Interceptor/Response.interceptor';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';
import { DomainErrorFilter } from '@/Shared/Infrastructure/ExceptionFilter/DomainError.filter';
import { I18nService } from 'nestjs-i18n';

export const sanitizeString = (str: string): string =>
  str
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .trim();

export const sanitizeObject = (
  obj: any,
  seen: WeakSet<object> = new WeakSet(),
): any => {
  if (typeof obj === 'string') return sanitizeString(obj);
  if (typeof obj !== 'object' || obj === null) return obj;

  if (Buffer.isBuffer(obj) || obj instanceof Date || obj instanceof RegExp) {
    return obj;
  }

  // Preservar objetos multipart de @fastify/multipart (contienen .fields circular y toBuffer())
  if (obj.type === 'file' || typeof obj.toBuffer === 'function') {
    return obj;
  }

  if (seen.has(obj)) {
    return obj;
  }
  seen.add(obj);

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeObject(item, seen));
  }

  const sanitized: Record<string, any> = {};
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('..') || key.includes('.')) {
      continue;
    }
    sanitized[key] = sanitizeObject(obj[key], seen);
  }
  return sanitized;
};

export const sanitizeMultipartBody = (body: any): any => {
  if (!body || typeof body !== 'object') return body;

  const sanitizeFieldItem = (item: any) => {
    if (!item || typeof item !== 'object') return;
    if (item.type === 'field' && typeof item.value === 'string') {
      item.value = sanitizeString(item.value);
    }
  };

  for (const key of Object.keys(body)) {
    const entry = body[key];
    if (Array.isArray(entry)) {
      entry.forEach(sanitizeFieldItem);
    } else {
      sanitizeFieldItem(entry);
    }
  }

  return body;
};

export async function AdapterConfigMain(
  app: NestFastifyApplication,
): Promise<NestFastifyApplication> {
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      validationError: { target: false },
    }),
  );

  const httpAdapter = app.get(HttpAdapterHost);

  app.useGlobalFilters(
    new HttpAdapterAllExceptionFilter(httpAdapter),
    new DomainErrorFilter(httpAdapter, app.get(I18nService)),
  );

  app.useGlobalInterceptors(new ResponseInterceptor());

  app.enableVersioning({
    type: VersioningType.URI,
  });

  const config = app.get(AppConfigService);

  app.enableCors({
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    origin: config.corsOrigins,
    credentials: true,
    maxAge: 86400,
  });

  await app.register(cookie);

  await app.register(compress, {
    brotliOptions: {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: 4,
        [constants.BROTLI_PARAM_LGWIN]: 22,
      },
    },
    encodings: ['br', 'gzip', 'deflate'],
    threshold: 1024,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: [`'self'`],
        styleSrc: [`'self'`, `'unsafe-inline'`],
        imgSrc: [`'self'`, 'data:', 'https:'],
        scriptSrc: [`'self'`, `https: 'unsafe-inline'`],
        connectSrc: [`'self'`],
        fontSrc: [`'self'`, 'https:', 'data:'],
        objectSrc: [`'none'`],
        mediaSrc: [`'self'`],
        frameSrc: [`'none'`],
        upgradeInsecureRequests: [],
      },
    },
    hsts: {
      maxAge: 63072000,
      includeSubDomains: true,
      preload: true,
    },
  });

  // ✅ Sanitización simple (sin encapsulación para aplicar a todas las rutas)
  const fastifyInstance = app.getHttpAdapter().getInstance();
  fastifyInstance.addHook(
    'preHandler',
    (request: any, _reply: any, done: () => void) => {
      if (request.body) {
        const isMultipart =
          typeof request.isMultipart === 'function' && request.isMultipart();

        if (isMultipart) {
          sanitizeMultipartBody(request.body);
        } else {
          request.body = sanitizeObject(request.body);
        }
      }
      if (request.query) request.query = sanitizeObject(request.query);
      done();
    },
  );

  await app.register(multipart, {
    throwFileSizeLimit: true,
    limits: {
      fileSize: 10 * 1024 * 1024,
      fieldNameSize: 5 * 1024 * 1024,
      fields: 5,
      fieldSize: 5 * 1024 * 1024,
      files: 5,
    },
    attachFieldsToBody: true,
  });

  await app.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: '3 minute',
    keyGenerator: (request) => request.ip,
    hook: 'onRequest',
    allowList: (request) => /^\/health/.test(request.url),
    errorResponseBuilder: () => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message:
        'Has superado el límite de solicitudes permitido. Por favor, intenta de nuevo después de tres minutos.',
    }),
  });

  return app;
}
