import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { SubscriptionCronService } from '@/Application/BackOffice/Subscriptions/CronJob/SubscriptionCron.service';
import { SubscriptionsRepository } from '@/Application/BackOffice/Subscriptions/Infrastructure/Repositories/Subscriptions.repository';
import { UsersModule } from '@/modules/users/users.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { SubscriptionsSchema } from '@/Shared/Domain/Schemas/Subscriptions.schema';

import { PlanModule } from '../Plan/Plan.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Subscriptions', schema: SubscriptionsSchema },
    ]),
    forwardRef(() => PlanModule),
    NotificationsModule,
    UsersModule,
  ],
  controllers: [],
  providers: [SubscriptionsRepository, SubscriptionCronService],
  exports: [SubscriptionsRepository],
})
export class SubscriptionsModule {}
