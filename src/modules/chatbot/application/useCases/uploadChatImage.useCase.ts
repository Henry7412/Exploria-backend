import { Inject, Injectable } from '@nestjs/common';

import {
  ChatActor,
  UploadedChatImage,
} from '@/modules/chatbot/domain/chatTypes';
import { ChatUnauthenticatedError } from '@/modules/chatbot/domain/errors/chatbot.errors';
import {
  CHAT_IMAGE_STORAGE,
  ChatImageFileInput,
  ChatImageStoragePort,
} from '@/modules/chatbot/domain/ports/chatImageStorage.port';

@Injectable()
export class UploadChatImageUseCase {
  constructor(
    @Inject(CHAT_IMAGE_STORAGE)
    private readonly storage: ChatImageStoragePort,
  ) {}

  async execute(
    actor: ChatActor | null,
    chatId: string,
    file: ChatImageFileInput,
  ): Promise<UploadedChatImage | null> {
    if (!actor?.id) throw new ChatUnauthenticatedError();
    return this.storage.uploadChatImage(actor.id, chatId, file);
  }
}
