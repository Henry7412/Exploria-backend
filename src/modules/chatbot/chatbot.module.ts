import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CreateNewChatUseCase } from '@/modules/chatbot/application/useCases/createNewChat.useCase';
import { CreateOrGetChatUseCase } from '@/modules/chatbot/application/useCases/createOrGetChat.useCase';
import { DeleteUserChatUseCase } from '@/modules/chatbot/application/useCases/deleteUserChat.useCase';
import { GenerateRecommendationUseCase } from '@/modules/chatbot/application/useCases/generateRecommendation.useCase';
import { GetChatMessagesUseCase } from '@/modules/chatbot/application/useCases/getChatMessages.useCase';
import { GetChatMetricsUseCase } from '@/modules/chatbot/application/useCases/getChatMetrics.useCase';
import { ListUserChatsUseCase } from '@/modules/chatbot/application/useCases/listUserChats.useCase';
import { SendChatMessageUseCase } from '@/modules/chatbot/application/useCases/sendChatMessage.useCase';
import { SyncChatMemoryUseCase } from '@/modules/chatbot/application/useCases/syncChatMemory.useCase';
import { SynthesizeSpeechUseCase } from '@/modules/chatbot/application/useCases/synthesizeSpeech.useCase';
import { TranscribeAudioUseCase } from '@/modules/chatbot/application/useCases/transcribeAudio.useCase';
import { UploadChatImageUseCase } from '@/modules/chatbot/application/useCases/uploadChatImage.useCase';
import { AI_COMPLETION_PROVIDER } from '@/modules/chatbot/domain/ports/aiCompletionProvider.port';
import { CHAT_CONFIG } from '@/modules/chatbot/domain/ports/chatConfig.port';
import { CHAT_IMAGE_STORAGE } from '@/modules/chatbot/domain/ports/chatImageStorage.port';
import { CHAT_METRICS_REPOSITORY } from '@/modules/chatbot/domain/ports/chatMetricsRepository.port';
import { CHAT_REPOSITORY } from '@/modules/chatbot/domain/ports/chatRepository.port';
import { SPEECH_PROVIDER } from '@/modules/chatbot/domain/ports/speechProvider.port';
import { GeminiCompletionAdapter } from '@/modules/chatbot/infrastructure/ai/geminiCompletion.adapter';
import { ChatBotController } from '@/modules/chatbot/infrastructure/http/chatBot.controller';
import { ChatMetricsController } from '@/modules/chatbot/infrastructure/http/chatMetrics.controller';
import { ChatSchema } from '@/modules/chatbot/infrastructure/persistence/chat.schema';
import { ChatMetricSchema } from '@/modules/chatbot/infrastructure/persistence/chatMetrics.schema';
import { MessageSchema } from '@/modules/chatbot/infrastructure/persistence/message.schema';
import { MongoChatRepository } from '@/modules/chatbot/infrastructure/persistence/mongoChat.repository';
import { MongoChatMetricsRepository } from '@/modules/chatbot/infrastructure/persistence/mongoChatMetrics.repository';
import { PromptHistorySchema } from '@/modules/chatbot/infrastructure/persistence/promptHistory.schema';
import { GeminiSpeechAdapter } from '@/modules/chatbot/infrastructure/speech/geminiSpeech.adapter';
import { S3ChatImageStorage } from '@/modules/chatbot/infrastructure/storage/s3ChatImage.storage';
import { CreditsModule } from '@/modules/credits/credits.module';
import { RagModule } from '@/modules/rag/rag.module';
import { SubscriptionsSchema } from '@/modules/subscriptions/infrastructure/persistence/subscriptions.schema';
import { SubscriptionsModule } from '@/modules/subscriptions/subscriptions.module';
import { UserSchema } from '@/modules/users/infrastructure/persistence/user.schema';
import { UsersModule } from '@/modules/users/users.module';
import { NationalitySchema } from '@/Shared/Domain/Schemas/Nationalities.schema';
import { GeminiModule } from '@/Shared/Infrastructure/Common/Gemini/Gemini.module';
import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';
import { PerspectiveService } from '@/Shared/Infrastructure/Interceptor/GeminiInterceptor/PerspectiveService';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Chat', schema: ChatSchema },
      { name: 'Messages', schema: MessageSchema },
      { name: 'PromptHistory', schema: PromptHistorySchema },
      { name: 'ChatMetric', schema: ChatMetricSchema },
      { name: 'Nationalities', schema: NationalitySchema },
      // Necesarios para populate('nationality')
      { name: 'Users', schema: UserSchema },
      { name: 'Subscriptions', schema: SubscriptionsSchema },
    ]),
    UsersModule,
    CreditsModule,
    SubscriptionsModule,
    GeminiModule,
    RagModule,
  ],
  controllers: [ChatBotController, ChatMetricsController],
  providers: [
    PerspectiveService,
    CreateOrGetChatUseCase,
    CreateNewChatUseCase,
    ListUserChatsUseCase,
    DeleteUserChatUseCase,
    SyncChatMemoryUseCase,
    SendChatMessageUseCase,
    GenerateRecommendationUseCase,
    GetChatMessagesUseCase,
    TranscribeAudioUseCase,
    SynthesizeSpeechUseCase,
    UploadChatImageUseCase,
    GetChatMetricsUseCase,
    { provide: CHAT_REPOSITORY, useClass: MongoChatRepository },
    { provide: CHAT_METRICS_REPOSITORY, useClass: MongoChatMetricsRepository },
    { provide: AI_COMPLETION_PROVIDER, useClass: GeminiCompletionAdapter },
    { provide: SPEECH_PROVIDER, useClass: GeminiSpeechAdapter },
    { provide: CHAT_IMAGE_STORAGE, useClass: S3ChatImageStorage },
    {
      provide: CHAT_CONFIG,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => config.chat,
    },
  ],
  // Exportados para que futuros canales (ej. WhatsApp) consuman casos de uso limpios.
  exports: [
    CreateOrGetChatUseCase,
    SendChatMessageUseCase,
    GenerateRecommendationUseCase,
  ],
})
export class ChatBotModule {}
