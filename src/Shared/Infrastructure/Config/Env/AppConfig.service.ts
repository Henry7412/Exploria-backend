import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { EnvironmentVariables } from './env.validation';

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

  get openai() {
    return { apiKey: this.config.get('OPENAI_API_KEY', { infer: true }) };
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
    return {
      secret: this.config.get('HASH_JWT_AUTH', { infer: true }),
      expiresIn: '24h' as const,
    };
  }

  get auth() {
    return {
      frontendUrl: this.config.get('FRONTEND_URL', { infer: true }),
      passwordResetTtlMinutes:
        this.config.get('PASSWORD_RESET_TTL_MINUTES', { infer: true }) ?? 15,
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

  get whatsapp() {
    return {
      verifyToken:
        this.config.get('WHATSAPP_VERIFY_TOKEN', { infer: true }) ?? '',
      phoneNumberId: this.config.get('WHATSAPP_PHONE_NUMBER_ID', {
        infer: true,
      }),
      apiVersion:
        this.config.get('WHATSAPP_API_VERSION', { infer: true }) || 'v24.0',
      allowedTo: this.config.get('WHATSAPP_ALLOWED_TO', { infer: true }) ?? '',
      token: this.config.get('WHATSAPP_TOKEN', { infer: true }),
    };
  }
}
