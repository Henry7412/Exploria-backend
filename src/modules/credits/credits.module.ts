import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CancelCreditUseCase } from '@/modules/credits/application/useCases/cancelCredit.useCase';
import { GetCreditDetailUseCase } from '@/modules/credits/application/useCases/getCreditDetail.useCase';
import { GetUserCreditsBalanceUseCase } from '@/modules/credits/application/useCases/getUserCreditsBalance.useCase';
import { GrantUserCreditsUseCase } from '@/modules/credits/application/useCases/grantUserCredits.useCase';
import { ListCreditsUseCase } from '@/modules/credits/application/useCases/listCredits.useCase';
import { MarkCreditPaidUseCase } from '@/modules/credits/application/useCases/markCreditPaid.useCase';
import { RequestUserCreditsUseCase } from '@/modules/credits/application/useCases/requestUserCredits.useCase';
import { CREDITS_REPOSITORY } from '@/modules/credits/domain/ports/creditsRepository.port';
import { BackOfficeCreditsController } from '@/modules/credits/infrastructure/http/backOfficeCredits.controller';
import { LandingCreditsController } from '@/modules/credits/infrastructure/http/landingCredits.controller';
import { CreditsSchema } from '@/modules/credits/infrastructure/persistence/credits.schema';
import { MongoCreditsRepository } from '@/modules/credits/infrastructure/persistence/mongoCredits.repository';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { PackagesModule } from '@/modules/packages/packages.module';
import { UsersModule } from '@/modules/users/users.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'Credits', schema: CreditsSchema }]),
    PackagesModule,
    UsersModule,
    NotificationsModule,
  ],
  controllers: [BackOfficeCreditsController, LandingCreditsController],
  providers: [
    RequestUserCreditsUseCase,
    GetUserCreditsBalanceUseCase,
    ListCreditsUseCase,
    GetCreditDetailUseCase,
    MarkCreditPaidUseCase,
    CancelCreditUseCase,
    GrantUserCreditsUseCase,
    { provide: CREDITS_REPOSITORY, useClass: MongoCreditsRepository },
  ],
  exports: [CREDITS_REPOSITORY],
})
export class CreditsModule {}
