import { IsNotEmpty } from 'class-validator';

import { UploadFileInput } from '@/modules/users/domain/ports/userPictureStorage.port';

export class UserPictureDto {
  @IsNotEmpty()
  file: UploadFileInput;
}
