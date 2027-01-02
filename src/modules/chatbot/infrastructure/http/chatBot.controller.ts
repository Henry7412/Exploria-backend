import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  StreamableFile,
  UseInterceptors,
} from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';

import { CreateNewChatUseCase } from '@/modules/chatbot/application/useCases/createNewChat.useCase';
import { CreateOrGetChatUseCase } from '@/modules/chatbot/application/useCases/createOrGetChat.useCase';
import { DeleteUserChatUseCase } from '@/modules/chatbot/application/useCases/deleteUserChat.useCase';
import { GenerateRecommendationUseCase } from '@/modules/chatbot/application/useCases/generateRecommendation.useCase';
import { GetChatMessagesUseCase } from '@/modules/chatbot/application/useCases/getChatMessages.useCase';
import { ListUserChatsUseCase } from '@/modules/chatbot/application/useCases/listUserChats.useCase';
import {
  SendChatMessageFile,
  SendChatMessageUseCase,
} from '@/modules/chatbot/application/useCases/sendChatMessage.useCase';
import { SyncChatMemoryUseCase } from '@/modules/chatbot/application/useCases/syncChatMemory.useCase';
import { SynthesizeSpeechUseCase } from '@/modules/chatbot/application/useCases/synthesizeSpeech.useCase';
import { TranscribeAudioUseCase } from '@/modules/chatbot/application/useCases/transcribeAudio.useCase';
import { UploadChatImageUseCase } from '@/modules/chatbot/application/useCases/uploadChatImage.useCase';
import { ChatActor } from '@/modules/chatbot/domain/chatTypes';
import { ChatIdParamDto } from '@/modules/chatbot/infrastructure/http/dto/chatIdParam.dto';
import { ChatMemoryDto } from '@/modules/chatbot/infrastructure/http/dto/chatMemory.dto';
import { ChatPaginationQueryDto } from '@/modules/chatbot/infrastructure/http/dto/chatPaginationQuery.dto';
import {
  AudioUploadDto,
  ChatImageUploadDto,
  TextToSpeechDto,
} from '@/modules/chatbot/infrastructure/http/dto/media.dto';
import { RecommendationDto } from '@/modules/chatbot/infrastructure/http/dto/recommendation.dto';
import { SendMessageDto } from '@/modules/chatbot/infrastructure/http/dto/sendMessage.dto';
import { StoreChatDto } from '@/modules/chatbot/infrastructure/http/dto/storeChat.dto';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';
import { GetAuth } from '@/Shared/Infrastructure/Decorator/Auth.decorator';
import { Guest } from '@/Shared/Infrastructure/Decorator/Guest.decorator';
import { getCurrentLocale } from '@/Shared/Infrastructure/Helper/I18n.helper';
import { SubscriptionGuardInterceptor } from '@/Shared/Infrastructure/Interceptor/GeminiInterceptor/SubscriptionGuardInterceptor';
import { TransformBodyFileInterceptor } from '@/Shared/Infrastructure/Interceptor/TransformBodyFile.interceptor';
import { TransformBodyImageFileInterceptor } from '@/Shared/Infrastructure/Interceptor/TransformBodyImageFileInterceptor';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

const toChatActor = (auth: AuthDto | null | undefined): ChatActor | null =>
  auth?._id
    ? {
        id: String(auth._id),
        names: auth.names ?? 'Anonymous',
        lastNames: auth.lastNames ?? '',
        picturePath: auth.picturePath ?? null,
      }
    : null;

@Controller('landing')
export class ChatBotController {
  constructor(
    private readonly createOrGetChat: CreateOrGetChatUseCase,
    private readonly createNewChat: CreateNewChatUseCase,
    private readonly listUserChats: ListUserChatsUseCase,
    private readonly deleteUserChat: DeleteUserChatUseCase,
    private readonly syncChatMemory: SyncChatMemoryUseCase,
    private readonly sendChatMessage: SendChatMessageUseCase,
    private readonly generateRecommendation: GenerateRecommendationUseCase,
    private readonly getChatMessages: GetChatMessagesUseCase,
    private readonly transcribeAudio: TranscribeAudioUseCase,
    private readonly synthesizeSpeech: SynthesizeSpeechUseCase,
    private readonly uploadChatImage: UploadChatImageUseCase,
    private readonly i18n: I18nService,
  ) {}

  @Guest()
  @Post('chat')
  async storeChat(@GetAuth() auth: AuthDto, @Body() body: StoreChatDto) {
    const { justCreated, ...data } = await this.createOrGetChat.execute(
      toChatActor(auth),
      body.deviceId,
      { forceNew: body.forceNew },
    );
    const msgKey = justCreated ? 'message.created' : 'message.retrieved';
    return successResponse(this.i18n, msgKey, data);
  }

  @Get('chats')
  async listChats(@GetAuth() auth: AuthDto) {
    const response = await this.listUserChats.execute(toChatActor(auth));
    return successResponse(this.i18n, 'message.found', response);
  }

  @Delete('chat/:chatId')
  async deleteChat(
    @GetAuth() auth: AuthDto,
    @Param() { chatId }: ChatIdParamDto,
  ) {
    const response = await this.deleteUserChat.execute(
      toChatActor(auth),
      chatId,
    );
    return successResponse(this.i18n, 'message.deleted', response);
  }

  @Guest()
  @Post('chat/new')
  async newChat(@GetAuth() auth: AuthDto, @Body() body: StoreChatDto) {
    const response = await this.createNewChat.execute(
      toChatActor(auth),
      body.deviceId,
    );
    return successResponse(this.i18n, 'message.created', response);
  }

  @Put('chat/memory-sync')
  async memorySync(@GetAuth() auth: AuthDto, @Body() body: ChatMemoryDto) {
    const { chatId, ...memory } = body;
    const response = await this.syncChatMemory.execute(
      toChatActor(auth),
      chatId,
      memory,
    );
    return successResponse(this.i18n, 'message.updated', response);
  }

  @UseInterceptors(SubscriptionGuardInterceptor)
  @Guest()
  @Post('chat/recommendation')
  async recommendation(
    @GetAuth() auth: AuthDto,
    @Body() body: RecommendationDto,
  ) {
    const response = await this.generateRecommendation.execute(
      toChatActor(auth),
      {
        action: body.action,
        chatId: body.chatId ?? null,
        deviceId: body.deviceId,
        lang: getCurrentLocale(),
      },
    );
    return successResponse(this.i18n, 'message.updated', { items: [response] });
  }

  @Guest()
  @Post('chat/:chatId/message')
  @UseInterceptors(
    SubscriptionGuardInterceptor,
    new TransformBodyImageFileInterceptor(SendMessageDto),
  )
  async sendMessage(
    @Req()
    req: {
      body: SendMessageDto;
      file?: SendChatMessageFile | null;
      files?: SendChatMessageFile[];
    },
    @GetAuth() auth: AuthDto,
    @Param() { chatId }: ChatIdParamDto,
    @Body() body: SendMessageDto,
  ) {
    const payload = req.body ?? body;
    const files =
      req.files && req.files.length > 0
        ? req.files
        : req.file
          ? [req.file]
          : payload.file
            ? [payload.file]
            : [];

    const response = await this.sendChatMessage.execute(toChatActor(auth), {
      chatId,
      deviceId: payload.deviceId,
      value: payload.value,
      files,
      lang: getCurrentLocale(),
    });
    return successResponse(this.i18n, 'message.created', response);
  }

  @Guest()
  @Get('chat/:chatId/messages')
  async messages(
    @GetAuth() auth: AuthDto,
    @Param() { chatId }: ChatIdParamDto,
    @Query() { page, pageSize, deviceId }: ChatPaginationQueryDto,
  ) {
    const response = await this.getChatMessages.execute(
      toChatActor(auth),
      chatId,
      page,
      pageSize,
      deviceId,
    );
    return successResponse(this.i18n, null, response);
  }

  @Post('message/audio')
  @UseInterceptors(new TransformBodyFileInterceptor(AudioUploadDto))
  async audio(@GetAuth() auth: AuthDto, @Body() body: AudioUploadDto) {
    const response = await this.transcribeAudio.execute(
      toChatActor(auth),
      body.file,
    );
    return successResponse(this.i18n, 'message.created', response);
  }

  @Post('message/tts')
  async tts(@GetAuth() auth: AuthDto, @Body() body: TextToSpeechDto) {
    const { audioBuffer, mimeType } = await this.synthesizeSpeech.execute(
      toChatActor(auth),
      body,
    );
    return new StreamableFile(audioBuffer, {
      type: mimeType,
      disposition: 'inline',
    });
  }

  @Post('chatbot/image/:chatId')
  @UseInterceptors(new TransformBodyImageFileInterceptor(ChatImageUploadDto))
  async uploadImage(
    @GetAuth() auth: AuthDto,
    @Param() { chatId }: ChatIdParamDto,
    @Req() req: { file?: SendChatMessageFile | null },
  ) {
    const file = req.file;
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    const response = await this.uploadChatImage.execute(
      toChatActor(auth),
      chatId,
      {
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        buffer: Buffer.from(file.bufferBase64, 'base64'),
      },
    );
    return successResponse(this.i18n, 'message.created', response);
  }
}
