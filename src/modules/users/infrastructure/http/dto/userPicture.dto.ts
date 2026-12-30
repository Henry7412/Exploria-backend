import { IsOptional } from 'class-validator';

import { UploadFileInput } from '@/modules/users/domain/ports/userPictureStorage.port';

export class UserPictureDto {
  @IsOptional()
  file?: UploadFileInput;
}
