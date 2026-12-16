import { IsMongoId } from 'class-validator';

export class SubscriptionIdParamDto {
  @IsMongoId()
  id: string;
}
