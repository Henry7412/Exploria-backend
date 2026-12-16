import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { BadGatewayException, Injectable } from '@nestjs/common';

import { UploadedChatImage } from '@/modules/chatbot/domain/chatTypes';
import {
  ChatImageFileInput,
  ChatImageStoragePort,
} from '@/modules/chatbot/domain/ports/chatImageStorage.port';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';
import { Logger } from '@/Shared/Infrastructure/Logger/Logger';
import {
  generateUniqueName,
  isImage,
} from '@/Shared/Infrastructure/Upload/CommonImage.upload';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

@Injectable()
export class S3ChatImageStorage implements ChatImageStoragePort {
  constructor(private readonly config: AppConfigService) {}

  async uploadChatImage(
    userId: string,
    chatId: string,
    file: ChatImageFileInput,
  ): Promise<UploadedChatImage | null> {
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
      const key = `chatbot/${userId}/${chatId}/${uniqueName}`;

      await client.send(
        new PutObjectCommand({
          Bucket: s3.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        }),
      );

      return {
        fullUrl: s3.publicUrl ? `${s3.publicUrl}/${key}` : null,
        key,
        mimeType: file.mimetype,
        size: file.size,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      new Logger().errorMessage('Error uploading chatbot image to S3', msg);
      throw new BadGatewayException('Error uploading chatbot image to S3');
    }
  }
}
