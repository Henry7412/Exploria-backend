import { IsMongoId, IsOptional } from 'class-validator';

export class RequestCreditsDto {
  @IsOptional()
  @IsMongoId()
  package?: string;
}
