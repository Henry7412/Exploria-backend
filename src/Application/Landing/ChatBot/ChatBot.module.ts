import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ChatBotService } from '@/Application/Landing/ChatBot/Infrastructure/Services/ChatBot.service';
import { ChatBotRepository } from '@/Application/Landing/ChatBot/Infrastructure/Repositories/ChatBot.repository';
import { StoreChatBotController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/StoreChatBot.controller';
import { UsersModule } from '@/modules/users/users.module';
import { CreditsSchema } from '@/modules/credits/infrastructure/persistence/credits.schema';
import { SubscriptionsSchema } from '@/modules/subscriptions/infrastructure/persistence/subscriptions.schema';
import { UserSchema } from '@/modules/users/infrastructure/persistence/user.schema';
import { ChatSchema } from '@/Shared/Domain/Schemas/Chat.schema';
import { StoreChatBotUseCase } from '@/Application/Landing/ChatBot/Application/Post/StoreChatBot.useCase';
import { MessageSchema } from '@/Shared/Domain/Schemas/Message.schema';
import { ChatMemorySyncController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/ChatMemorySync.controller';
import { ChatMemorySyncUseCase } from '@/Application/Landing/ChatBot/Application/Put/ChatBotMemorySync.useCase';
import { NewChatBotUseCase } from '@/Application/Landing/ChatBot/Application/Post/NewChatBot.useCase';
import { NewChatBotController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/NewChatBot.controller';
import { StoreConversationUseCase } from '@/Application/Landing/ChatBot/Application/Post/StoreConversation.useCase';
import { PerspectiveService } from '@/Shared/Infrastructure/Interceptor/GeminiInterceptor/PerspectiveService';
import { StoreConversationController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/StoreConversation.controller';
import { GeminiModule } from '@/Shared/Infrastructure/Common/Gemini/Gemini.module';
import { CreditsModule } from '@/modules/credits/credits.module';
import { PromptHistorySchema } from '@/Shared/Domain/Schemas/PromptHistory.schema';
import { ChatDetailController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/ChatDetail.controller';
import { ChatDetailUseCase } from '@/Application/Landing/ChatBot/Application/Get/ChatDetail.useCase';
import { GeminiRecommendationUseCase } from '@/Application/Landing/ChatBot/Application/Post/GeminiRecommendation.useCase';
import { GeminiRecommendationController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/GeminiRecommendation.controller';
import { AudioMessageController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/AudioMessage.controller';
import { AudioMessageUseCase } from '@/Application/Landing/ChatBot/Application/Post/AudioMessage.useCase';
import { AudioToTextMessageController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/AudioToTextMessage.controller';
import { AudioToTextMessageUseCase } from '@/Application/Landing/ChatBot/Application/Post/AudioToTextMessage.useCase';
import { ChatbotImageController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/ChabotImage.controller';
import { ChatbotImageUseCase } from '@/Application/Landing/ChatBot/Application/Post/ChabotImage.useCase';
import { NationalitySchema } from '@/Shared/Domain/Schemas/Nationalities.schema';
import { RagModule } from '@/Application/Landing/Rag/Rag.module';
import { RedisConfigMain } from '@/Shared/Infrastructure/Config/Redis/RedisConfig.main';

import { ChatMetricsRepository } from '@/Application/Landing/ChatBot/Infrastructure/Repositories/ChatMetrics.repository';
import { MetricsController } from '@/Application/Landing/ChatBot/Infrastructure/Controllers/Metrics.controller';
import { ChatMetricSchema } from '@/Shared/Domain/Schemas/ChatMetrics.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Chat', schema: ChatSchema },
      { name: 'Messages', schema: MessageSchema },
      { name: 'Users', schema: UserSchema },
      { name: 'PromptHistory', schema: PromptHistorySchema },
      { name: 'User', schema: UserSchema },
      { name: 'Subscriptions', schema: SubscriptionsSchema },
      { name: 'Credits', schema: CreditsSchema },
      { name: 'Nationalities', schema: NationalitySchema },
      { name: 'ChatMetric', schema: ChatMetricSchema },
    ]),
    // BullModule.registerQueue({ name: 'FileMessageJob' }),
    GeminiModule,
    CreditsModule,
    UsersModule,
    RagModule,
    RedisConfigMain,
  ],
  controllers: [
    StoreConversationController,
    ChatDetailController,
    StoreChatBotController,
    GeminiRecommendationController,
    NewChatBotController,
    ChatMemorySyncController,
    // ChatHistoryController,
    // FileMessageController,
    // PlannerController,
    AudioMessageController,
    AudioToTextMessageController,
    ChatbotImageController,
    MetricsController,
  ],
  providers: [
    ChatBotService,
    ChatBotRepository,
    StoreConversationUseCase,
    ChatDetailUseCase,
    StoreChatBotUseCase,
    GeminiRecommendationUseCase,
    NewChatBotUseCase,
    PerspectiveService,
    ChatMemorySyncUseCase,
    // ChatHistoryUseCase,
    // FileMessageUseCase,
    // PlannerUseCase,
    AudioMessageUseCase,
    AudioToTextMessageUseCase,
    ChatbotImageUseCase,
    ChatMetricsRepository,
  ],
  exports: [ChatBotService, ChatBotRepository, ChatMetricsRepository],
})
export class ChatBotModule {}
