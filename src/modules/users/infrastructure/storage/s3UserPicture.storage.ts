import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  UploadedPicture,
  UploadFileInput,
  UserPictureStoragePort,
} from '@/modules/users/domain/ports/userPictureStorage.port';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';
import { Logger } from '@/Shared/Infrastructure/Logger/Logger';
import {
  generateUniqueName,
  isImage,
} from '@/Shared/Infrastructure/Upload/CommonImage.upload';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

@Injectable()
export class S3UserPictureStorage implements UserPictureStoragePort {
  constructor(private readonly config: AppConfigService) {}

  async uploadUserPicture(
    userId: string,
    file: UploadFileInput,
  ): Promise<UploadedPicture | null> {
    try {
      if (!isImage(file.mimetype) || file.size > MAX_IMAGE_BYTES) {
        return null;
      }

      const s3 = this.config.awsS3;
      const client = new S3Client({
        region: s3.region,
        credentials: {
          accessKeyId: s3.accessKeyId ?? '',
          secretAccessKey: s3.secretAccessKey ?? '',
        },
      });

      const uniqueName = generateUniqueName(file);
      const key = `user/${userId}/picture/${uniqueName}`;

      await client.send(
        new PutObjectCommand({
          Bucket: s3.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        }),
      );

      return {
        fullPathPicture: s3.publicUrl ? `${s3.publicUrl}/${key}` : null,
        pathPicture: key,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      new Logger().errorMessage('Error uploading image to S3', message);
      throw new NotFoundException('Error uploading image to S3');
    }
  }
}
