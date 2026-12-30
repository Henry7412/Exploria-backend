import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Put,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';

import { UpdateProfileUseCase } from '@/modules/users/application/useCases/updateProfile.useCase';
import { UploadUserPictureUseCase } from '@/modules/users/application/useCases/uploadUserPicture.useCase';
import { UpdateProfileDto } from '@/modules/users/infrastructure/http/dto/updateProfile.dto';
import { UserPictureDto } from '@/modules/users/infrastructure/http/dto/userPicture.dto';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';
import { GetAuth } from '@/Shared/Infrastructure/Decorator/Auth.decorator';
import { TransformBodyImageFileInterceptor } from '@/Shared/Infrastructure/Interceptor/TransformBodyImageFileInterceptor';
import { JwtAuthGuard } from '@/Shared/Infrastructure/Jwt/Guards/JwtAuth.guard';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

interface UploadedImageRequestFile {
  originalname?: string;
  mimetype: string;
  size: number;
  bufferBase64: string;
}

@Controller()
export class UsersController {
  constructor(
    private readonly updateProfile: UpdateProfileUseCase,
    private readonly uploadUserPicture: UploadUserPictureUseCase,
    private readonly i18n: I18nService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Put('user-profile/update')
  async update(@GetAuth() auth: AuthDto, @Body() body: UpdateProfileDto) {
    const { nationality, ...rest } = body;
    await this.updateProfile.execute(String(auth._id), {
      ...rest,
      nationalityId: nationality,
    });

    return successResponse(this.i18n, 'message.updated');
  }

  @UseGuards(JwtAuthGuard)
  @Post('user/picture')
  @UseInterceptors(new TransformBodyImageFileInterceptor(UserPictureDto))
  async picture(
    @GetAuth() auth: AuthDto,
    @Req() req: { file?: UploadedImageRequestFile | null },
  ) {
    const file = req.file;
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    const uploaded = await this.uploadUserPicture.execute(String(auth._id), {
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      buffer: Buffer.from(file.bufferBase64, 'base64'),
    });

    return successResponse(this.i18n, 'message.updated', uploaded);
  }
}
