import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { BackOfficeCreditsModule } from '@/Application/BackOffice/Credits/BackOfficeCredits.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { PlansModule } from '@/modules/plans/plans.module';
import { CancelPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/cancelPlanSubscription.useCase';
import { ExpireSubscriptionsUseCase } from '@/modules/subscriptions/application/useCases/expireSubscriptions.useCase';
import { ListUserPlansUseCase } from '@/modules/subscriptions/application/useCases/listUserPlans.useCase';
import { MarkPlanPaidUseCase } from '@/modules/subscriptions/application/useCases/markPlanPaid.useCase';
import { NotifyExpiringSubscriptionsUseCase } from '@/modules/subscriptions/application/useCases/notifyExpiringSubscriptions.useCase';
import { RequestPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/requestPlanSubscription.useCase';
import { SUBSCRIPTION_CREDITS_GRANTER } from '@/modules/subscriptions/domain/ports/subscriptionCreditsGranter.port';
import { SUBSCRIPTIONS_REPOSITORY } from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import { LegacySubscriptionCreditsAdapter } from '@/modules/subscriptions/infrastructure/credits/legacySubscriptionCredits.adapter';
import { SubscriptionCron } from '@/modules/subscriptions/infrastructure/cron/subscription.cron';
import { BackOfficeSubscriptionsController } from '@/modules/subscriptions/infrastructure/http/backOfficeSubscriptions.controller';
import { LandingSubscriptionsController } from '@/modules/subscriptions/infrastructure/http/landingSubscriptions.controller';
import { MongoSubscriptionsRepository } from '@/modules/subscriptions/infrastructure/persistence/mongoSubscriptions.repository';
import { SubscriptionsSchema } from '@/modules/subscriptions/infrastructure/persistence/subscriptions.schema';
import { UsersModule } from '@/modules/users/users.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Subscriptions', schema: SubscriptionsSchema },
    ]),
    PlansModule,
    UsersModule,
    NotificationsModule,
    BackOfficeCreditsModule,
  ],
  controllers: [
    BackOfficeSubscriptionsController,
    LandingSubscriptionsController,
  ],
  providers: [
    RequestPlanSubscriptionUseCase,
    ListUserPlansUseCase,
    MarkPlanPaidUseCase,
    CancelPlanSubscriptionUseCase,
    ExpireSubscriptionsUseCase,
    NotifyExpiringSubscriptionsUseCase,
    SubscriptionCron,
    {
      provide: SUBSCRIPTIONS_REPOSITORY,
      useClass: MongoSubscriptionsRepository,
    },
    {
      provide: SUBSCRIPTION_CREDITS_GRANTER,
      useClass: LegacySubscriptionCreditsAdapter,
    },
  ],
  exports: [SUBSCRIPTIONS_REPOSITORY],
})
export class SubscriptionsModule {}
