import { IsMongoId, IsNotEmpty } from 'class-validator';

export class ChatIdParamDto {
  @IsNotEmpty({ message: 'Chat ID is required' })
  @IsMongoId()
  chatId: string;
}
