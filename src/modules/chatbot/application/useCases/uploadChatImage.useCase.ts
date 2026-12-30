import { Inject, Injectable, Optional } from '@nestjs/common';

import {
  ChatActor,
  UploadedChatImage,
} from '@/modules/chatbot/domain/chatTypes';
import {
  ChatUnauthenticatedError,
  ChatValidationError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  CHAT_IMAGE_STORAGE,
  ChatImageFileInput,
  ChatImageStoragePort,
} from '@/modules/chatbot/domain/ports/chatImageStorage.port';
import { GetUserCapabilitiesUseCase } from '@/modules/subscriptions/application/useCases/getUserCapabilities.useCase';

@Injectable()
export class UploadChatImageUseCase {
  constructor(
    @Inject(CHAT_IMAGE_STORAGE)
    private readonly storage: ChatImageStoragePort,
    @Optional()
    private readonly capabilities?: GetUserCapabilitiesUseCase,
  ) {}

  async execute(
    actor: ChatActor | null,
    chatId: string,
    file: ChatImageFileInput,
  ): Promise<UploadedChatImage | null> {
    if (!actor?.id) throw new ChatUnauthenticatedError();

    if (this.capabilities) {
      const caps = await this.capabilities.execute(actor.id);
      if (!caps.canUseImages) {
        throw new ChatValidationError(
          'El análisis de imágenes está disponible en el Plan Mensual. Mejora tu plan para enviar fotos.',
        );
      }
    }

    return this.storage.uploadChatImage(actor.id, chatId, file);
  }
}
