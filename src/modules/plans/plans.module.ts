import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ListAvailablePlansUseCase } from '@/modules/plans/application/useCases/listAvailablePlans.useCase';
import { PLANS_REPOSITORY } from '@/modules/plans/domain/ports/plansRepository.port';
import { LandingPlansController } from '@/modules/plans/infrastructure/http/landingPlans.controller';
import { MongoPlansRepository } from '@/modules/plans/infrastructure/persistence/mongoPlans.repository';
import { PlanSchema } from '@/modules/plans/infrastructure/persistence/plan.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Plans', schema: PlanSchema }])],
  controllers: [LandingPlansController],
  providers: [
    ListAvailablePlansUseCase,
    { provide: PLANS_REPOSITORY, useClass: MongoPlansRepository },
  ],
  exports: [PLANS_REPOSITORY],
})
export class PlansModule {}
