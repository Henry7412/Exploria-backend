import { IsMongoId } from 'class-validator';

export class CreditIdParamDto {
  @IsMongoId()
  id: string;
}
