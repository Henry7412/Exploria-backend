import { Inject, Injectable } from '@nestjs/common';

import {
  USER_PICTURE_STORAGE,
  UploadedPicture,
  UploadFileInput,
  UserPictureStoragePort,
} from '@/modules/users/domain/ports/userPictureStorage.port';

@Injectable()
export class UploadUserPictureUseCase {
  constructor(
    @Inject(USER_PICTURE_STORAGE)
    private readonly storage: UserPictureStoragePort,
  ) {}

  async execute(
    userId: string,
    file: UploadFileInput,
  ): Promise<UploadedPicture | null> {
    return this.storage.uploadUserPicture(userId, file);
  }
}
