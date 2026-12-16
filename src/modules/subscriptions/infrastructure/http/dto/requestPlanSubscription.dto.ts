import { IsBoolean, IsMongoId, IsNotEmpty } from 'class-validator';

export class RequestPlanSubscriptionDto {
  @IsNotEmpty()
  @IsMongoId()
  plan: string;

  @IsNotEmpty()
  @IsBoolean()
  annual: boolean;
}
