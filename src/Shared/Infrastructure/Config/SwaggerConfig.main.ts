import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

export function setupSwagger(app: NestFastifyApplication): void {
  const config = app.get(AppConfigService);
  if (config.isProduction) return;

  const docConfig = new DocumentBuilder()
    .setTitle('ExplorIA API')
    .setDescription(
      'API modular hexagonal de ExplorIA (auth, chatbot IA, RAG, paquetes, planes, suscripciones y créditos).',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, docConfig);
  SwaggerModule.setup('docs', app, document);
}
