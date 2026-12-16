import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { I18nService } from 'nestjs-i18n';

import { GetChatMetricsUseCase } from '@/modules/chatbot/application/useCases/getChatMetrics.useCase';
import { ChatChannel } from '@/modules/chatbot/domain/chatTypes';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { Roles } from '@/Shared/Infrastructure/Decorator/Roles.decorator';
import { SubscriptionGuardInterceptor } from '@/Shared/Infrastructure/Interceptor/GeminiInterceptor/SubscriptionGuardInterceptor';
import { JwtAuthGuard } from '@/Shared/Infrastructure/Jwt/Guards/JwtAuth.guard';
import { RolesGuard } from '@/Shared/Infrastructure/Jwt/Guards/Roles.guard';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

function parseDateOrThrow(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`Invalid date: ${value}`);
  }
  return date;
}

function parseChannelOrThrow(value?: string): ChatChannel | undefined {
  if (!value) return undefined;
  if (value !== 'web' && value !== 'whatsapp') {
    throw new BadRequestException(`Invalid channel: ${value}`);
  }
  return value;
}

function parseObjectIdStringOrThrow(value?: string): string | undefined {
  if (!value) return undefined;
  if (!Types.ObjectId.isValid(value)) {
    throw new BadRequestException(`Invalid ObjectId: ${value}`);
  }
  return value;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRoleEnum.ADMIN)
@Controller('landing/chat/metrics')
export class ChatMetricsController {
  constructor(
    private readonly getChatMetrics: GetChatMetricsUseCase,
    private readonly i18n: I18nService,
  ) {}

  @UseInterceptors(SubscriptionGuardInterceptor)
  @Get('summary')
  async summary(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('channel') channel?: string,
  ) {
    const result = await this.getChatMetrics.summary({
      from: parseDateOrThrow(from),
      to: parseDateOrThrow(to),
      channel: parseChannelOrThrow(channel),
    });

    return successResponse(this.i18n, 'message.retrieved', result);
  }

  @UseInterceptors(SubscriptionGuardInterceptor)
  @Get('list')
  async list(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('channel') channel?: string,
    @Query('chatId') chatId?: string,
    @Query('userId') userId?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit !== undefined ? Number(limit) : undefined;
    if (
      parsedLimit !== undefined &&
      (Number.isNaN(parsedLimit) || parsedLimit < 1)
    ) {
      throw new BadRequestException(`Invalid limit: ${limit}`);
    }

    const result = await this.getChatMetrics.list({
      from: parseDateOrThrow(from),
      to: parseDateOrThrow(to),
      channel: parseChannelOrThrow(channel),
      chatId: parseObjectIdStringOrThrow(chatId),
      userId: parseObjectIdStringOrThrow(userId),
      limit: parsedLimit,
    });

    return successResponse(this.i18n, 'message.retrieved', result);
  }
}
