import { Inject, Injectable, Optional } from '@nestjs/common';

import {
  ChatActor,
  UploadedChatImage,
} from '@/modules/chatbot/domain/chatTypes';
import {
  ChatForbiddenError,
  ChatNotFoundError,
  ChatUnauthenticatedError,
  ChatValidationError,
} from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  CHAT_IMAGE_STORAGE,
  ChatImageFileInput,
  ChatImageStoragePort,
} from '@/modules/chatbot/domain/ports/chatImageStorage.port';
import {
  CHAT_REPOSITORY,
  ChatRepositoryPort,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import { GetUserCapabilitiesUseCase } from '@/modules/subscriptions/application/useCases/getUserCapabilities.useCase';

@Injectable()
export class UploadChatImageUseCase {
  constructor(
    @Inject(CHAT_IMAGE_STORAGE)
    private readonly storage: ChatImageStoragePort,
    @Optional()
    private readonly capabilities?: GetUserCapabilitiesUseCase,
    @Optional()
    @Inject(CHAT_REPOSITORY)
    private readonly chats?: ChatRepositoryPort,
  ) {}

  async execute(
    actor: ChatActor | null,
    chatId: string,
    file: ChatImageFileInput,
  ): Promise<UploadedChatImage | null> {
    if (!actor?.id) throw new ChatUnauthenticatedError();

    if (this.chats) {
      const chat = await this.chats.findChatById(chatId);
      if (!chat) throw new ChatNotFoundError();
      if (!chat.createdById || chat.createdById !== actor.id) {
        throw new ChatForbiddenError();
      }
    }

    if (this.capabilities) {
      const caps = await this.capabilities.execute(actor.id);
      if (!caps.canUseImages) {
        throw new ChatValidationError(
          'validation.images_requires_monthly_plan',
        );
      }
    }

    return this.storage.uploadChatImage(actor.id, chatId, file);
  }
}
