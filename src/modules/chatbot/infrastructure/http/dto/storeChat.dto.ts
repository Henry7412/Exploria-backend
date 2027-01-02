import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class StoreChatDto {
  @IsNotEmpty()
  @IsString()
  deviceId: string;

  @IsOptional()
  @IsBoolean()
  forceNew?: boolean;
}
