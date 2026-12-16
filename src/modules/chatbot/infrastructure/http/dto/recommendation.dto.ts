import {
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

import { ActionTypeEnum } from '@/Shared/Infrastructure/Common/Enum/ActionType.enum';

export class RecommendationDto {
  @IsNotEmpty()
  @IsEnum(ActionTypeEnum)
  action: ActionTypeEnum;

  @IsOptional()
  @IsMongoId()
  chatId?: string | null;

  @IsNotEmpty()
  @IsString()
  deviceId: string;
}
