import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

import { SendChatMessageFile } from '@/modules/chatbot/application/useCases/sendChatMessage.useCase';

export class SendMessageDto {
  @IsOptional()
  @IsString()
  value?: string;

  @IsNotEmpty()
  @IsString()
  deviceId: string;

  @IsOptional()
  file?: SendChatMessageFile;
}
