import { IsOptional, IsString } from 'class-validator';

export class MarkPlanPaidDto {
  @IsOptional()
  @IsString()
  file?: string;
}
