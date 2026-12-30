import { Module } from '@nestjs/common';
import { RouterModule as Router } from '@nestjs/core';
import { AuthModule } from '@/modules/auth/auth.module';
import { UsersModule } from '@/modules/users/users.module';
import { ChatBotModule } from '@/modules/chatbot/chatbot.module';
import { CreditsModule } from '@/modules/credits/credits.module';
import { PackagesModule } from '@/modules/packages/packages.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { PlansModule } from '@/modules/plans/plans.module';
import { SubscriptionsModule } from '@/modules/subscriptions/subscriptions.module';
import { RagModule } from '@/modules/rag/rag.module';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    Router.register([
      { path: 'api/v1', module: AuthModule },
      { path: 'api/v1', module: UsersModule },
      { path: 'api/v1', module: ChatBotModule },
      { path: 'api/v1', module: CreditsModule },
      { path: 'api/v1', module: PackagesModule },
      { path: 'api/v1', module: NotificationsModule },
      { path: 'api/v1', module: PlansModule },
      { path: 'api/v1', module: SubscriptionsModule },
      { path: 'api/v1', module: RagModule },
    ]),
  ],
})
export class RouterModule {}
