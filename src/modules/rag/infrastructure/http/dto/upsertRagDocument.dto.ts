import { IsNotEmpty, IsString } from 'class-validator';

export class UpsertRagDocumentDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  text: string;
}
