import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { JwtModule } from '@/Shared/Infrastructure/Jwt/Jwt.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { EnvConfigModule } from '@/Shared/Infrastructure/Config/Env.main';
import { RedisConfigMain } from '@/Shared/Infrastructure/Config/Redis/RedisConfig.main';
import { I18nConfigMain } from '@/Shared/Infrastructure/Common/Language/I18nConfig.main';
import { MongoConfigMain } from '@/Shared/Infrastructure/Config/Mongo/MongoConfig.main';
import { RouterModule } from '@/Shared/Infrastructure/Route/Router.module';
import { UsersModule } from '@/modules/users/users.module';
import { ChatBotModule } from '@/Application/Landing/ChatBot/ChatBot.module';
import { CreditsModule } from '@/Application/Landing/Credits/Credits.module';
import { BackOfficeCreditsModule } from '@/Application/BackOffice/Credits/BackOfficeCredits.module';
import { PackagesModule } from '@/modules/packages/packages.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { PlansModule } from '@/modules/plans/plans.module';
import { SubscriptionsModule } from '@/modules/subscriptions/subscriptions.module';
import { RagModule } from '@/Application/Landing/Rag/Rag.module';
import { WhatsAppModule } from '@/Application/Landing/WhatsApp/WhatsApp.module';
import { HealthController } from '@/Shared/Infrastructure/Health/Health.controller';

@Module({
  controllers: [HealthController],
  imports: [
    EnvConfigModule,
    ScheduleModule.forRoot(),
    JwtModule,
    AuthModule,
    MongoConfigMain,
    RedisConfigMain,
    I18nConfigMain,
    RouterModule,
    UsersModule,
    ChatBotModule,
    CreditsModule,
    BackOfficeCreditsModule,
    PackagesModule,
    NotificationsModule,
    PlansModule,
    SubscriptionsModule,
    RagModule,
    WhatsAppModule,
  ],
})
export class AppModule {}
