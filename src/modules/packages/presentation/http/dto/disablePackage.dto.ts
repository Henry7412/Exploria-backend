import { IsBoolean } from 'class-validator';

export class DisablePackageDto {
  @IsBoolean()
  disable: boolean;
}
