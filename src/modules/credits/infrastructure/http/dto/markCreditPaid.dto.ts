import { IsOptional, IsString } from 'class-validator';

export class MarkCreditPaidDto {
  @IsOptional()
  @IsString()
  file?: string;
}
