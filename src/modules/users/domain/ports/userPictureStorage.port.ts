export const USER_PICTURE_STORAGE = Symbol('USER_PICTURE_STORAGE');

export interface UploadFileInput {
  buffer: Buffer;
  mimetype: string;
  size: number;
  filename?: string;
  originalname?: string;
}

export interface UploadedPicture {
  fullPathPicture: string | null;
  pathPicture: string;
}

export interface UserPictureStoragePort {
  uploadUserPicture(
    userId: string,
    file: UploadFileInput,
  ): Promise<UploadedPicture | null>;
}
