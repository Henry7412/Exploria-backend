import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { EnvironmentVariables } from './env.validation';

/** Convierte duraciones tipo `30m`, `7d`, `3600` a segundos. */
export function durationToSeconds(value: string, fallback: number): number {
  const match = /^(\d+)\s*([smhd])?$/i.exec(value.trim());
  if (!match) return fallback;
  const amount = Number(match[1]);
  const unit = (match[2] ?? 's').toLowerCase();
  const factor =
    unit === 'd' ? 86400 : unit === 'h' ? 3600 : unit === 'm' ? 60 : 1;
  return amount * factor;
}

/**
 * Acceso tipado a la configuración. Ninguna clase de negocio debería leer
 * `process.env` directamente: debe inyectar este servicio.
 */
@Injectable()
export class AppConfigService {
  constructor(
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  get isProduction(): boolean {
    return this.config.get('NODE_ENV', { infer: true }) === 'production';
  }

  get port(): number {
    return this.config.get('PORT', { infer: true }) ?? 3001;
  }

  /** Orígenes CORS permitidos; `true` = cualquiera (solo si no hay FRONTEND_URL). */
  get corsOrigins(): string[] | true {
    const raw = this.config.get('FRONTEND_URL', { infer: true });
    return raw ? raw.split(',').map((o) => o.trim()) : true;
  }

  get rateLimitMax(): number {
    return this.isProduction ? 100 : 1000;
  }

  get gemini() {
    return {
      apiKey: this.config.get('GEMINI_API_KEY', { infer: true })?.trim() ?? '',
      embeddingModel:
        this.config.get('GEMINI_EMBEDDING_MODEL', { infer: true }) ||
        'gemini-embedding-001',
    };
  }

  get chat() {
    return {
      geminiModel:
        this.config.get('GEMINI_MODEL', { infer: true }) ||
        'gemini-3.5-flash-lite',
      historyLimit: this.config.get('CHAT_HISTORY_LIMIT', { infer: true }) ?? 6,
    };
  }

  get google() {
    return {
      credentialsPath: this.config.get('GOOGLE_APPLICATION_CREDENTIALS', {
        infer: true,
      }),
    };
  }

  get awsS3() {
    return {
      region: this.config.get('AWS_S3_REGION', { infer: true }),
      accessKeyId: this.config.get('AWS_S3_KEY', { infer: true }),
      secretAccessKey: this.config.get('AWS_S3_SECRET', { infer: true }),
      bucket: this.config.get('AWS_S3_RESOURCE_BUCKET', { infer: true }),
      publicUrl: this.config.get('AWS_S3_URL', { infer: true }) ?? '',
    };
  }

  get mongo() {
    return {
      uri: this.config.get('CLUSTER_URI_MONGO', { infer: true }),
      dbName: this.config.get('CLUSTER_DB_NAME_MONGO', { infer: true }),
    };
  }

  get redis() {
    return {
      host: this.config.get('CLUSTER_HOST_REDIS', { infer: true }),
      port: this.config.get('REDIS_DB_PORT', { infer: true }),
      password: this.config.get('REDIS_PASSWORD', { infer: true }) || undefined,
    };
  }

  get jwt() {
    const secret = this.config.get('HASH_JWT_AUTH', { infer: true });
    const refreshExpiresIn =
      this.config.get('JWT_REFRESH_EXPIRES_IN', { infer: true })?.trim() ||
      '7d';

    return {
      secret,
      expiresIn:
        this.config.get('JWT_EXPIRES_IN', { infer: true })?.trim() || '30m',
      refreshSecret:
        this.config.get('JWT_REFRESH_SECRET', { infer: true })?.trim() ||
        `${secret}_refresh`,
      refreshExpiresIn,
      refreshTtlSeconds: durationToSeconds(refreshExpiresIn, 7 * 24 * 3600),
    };
  }

  get auth() {
    return {
      frontendUrl: this.config.get('FRONTEND_URL', { infer: true }),
      passwordResetTtlMinutes:
        this.config.get('PASSWORD_RESET_TTL_MINUTES', { infer: true }) ?? 15,
      welcomeCredits: this.config.get('WELCOME_CREDITS', { infer: true }) ?? 20,
    };
  }

  get smtp() {
    const user = this.config.get('SMTP_USER', { infer: true });
    return {
      host: this.config.get('SMTP_HOST', { infer: true }),
      port: this.config.get('SMTP_PORT', { infer: true }) ?? 587,
      user,
      pass: this.config.get('SMTP_PASS', { infer: true }),
      from: this.config.get('SMTP_FROM', { infer: true }) || user,
    };
  }
}
