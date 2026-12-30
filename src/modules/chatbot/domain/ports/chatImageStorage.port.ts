import { UploadedChatImage } from '@/modules/chatbot/domain/chatTypes';

export const CHAT_IMAGE_STORAGE = Symbol('CHAT_IMAGE_STORAGE');

export interface ChatImageFileInput {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname?: string;
  filename?: string;
}

export interface ChatImageStoragePort {
  uploadChatImage(
    userId: string,
    chatId: string,
    file: ChatImageFileInput,
  ): Promise<UploadedChatImage | null>;
}
