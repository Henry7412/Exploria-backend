import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CreditsModule } from '@/modules/credits/credits.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { PlansModule } from '@/modules/plans/plans.module';
import { CancelPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/cancelPlanSubscription.useCase';
import { ExpireSubscriptionsUseCase } from '@/modules/subscriptions/application/useCases/expireSubscriptions.useCase';
import { GetUserCapabilitiesUseCase } from '@/modules/subscriptions/application/useCases/getUserCapabilities.useCase';
import { ListUserPlansUseCase } from '@/modules/subscriptions/application/useCases/listUserPlans.useCase';
import { MarkPlanPaidUseCase } from '@/modules/subscriptions/application/useCases/markPlanPaid.useCase';
import { NotifyExpiringSubscriptionsUseCase } from '@/modules/subscriptions/application/useCases/notifyExpiringSubscriptions.useCase';
import { RequestPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/requestPlanSubscription.useCase';
import { SUBSCRIPTION_CREDITS_GRANTER } from '@/modules/subscriptions/domain/ports/subscriptionCreditsGranter.port';
import { SUBSCRIPTIONS_REPOSITORY } from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';
import { SubscriptionCreditsAdapter } from '@/modules/subscriptions/infrastructure/credits/subscriptionCredits.adapter';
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
    CreditsModule,
  ],
  controllers: [
    BackOfficeSubscriptionsController,
    LandingSubscriptionsController,
  ],
  providers: [
    RequestPlanSubscriptionUseCase,
    GetUserCapabilitiesUseCase,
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
      useClass: SubscriptionCreditsAdapter,
    },
  ],
  exports: [SUBSCRIPTIONS_REPOSITORY, GetUserCapabilitiesUseCase],
})
export class SubscriptionsModule {}
