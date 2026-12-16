import { IsMongoId } from 'class-validator';

export class PackageIdParamDto {
  @IsMongoId()
  id: string;
}
