import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { UsersModule } from '@/modules/users/users.module';
import { CreditsRepository } from '@/Application/Landing/Credits/Infrastructure/Repositories/Credits.repository';
import { CreditsSchema } from '@/Shared/Domain/Schemas/Credits.schema';
import { UserSchema } from '@/modules/users/infrastructure/persistence/user.schema';
import { LandingCreditsService } from '@/Application/Landing/Credits/Infrastructure/Services/LandingCredits.service';
import { CreditsUserRequestUseCase } from '@/Application/Landing/Credits/Application/Post/CreditUserRequest.useCase';
import { CreditsStrategy } from '@/Application/BackOffice/Credits/Infrastructure/Strategies/Credits.strategy';
import { PackagesModule } from '@/modules/packages/packages.module';
import { BackOfficeCreditsModule } from '@/Application/BackOffice/Credits/BackOfficeCredits.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { CreditsUserRequestController } from '@/Application/Landing/Credits/Infrastructure/Controllers/CreditsUserRequest.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Credits', schema: CreditsSchema },
      { name: 'User', schema: UserSchema },
    ]),
    UsersModule,
    PackagesModule,
    forwardRef(() => BackOfficeCreditsModule),
    NotificationsModule,
  ],
  controllers: [CreditsUserRequestController],
  providers: [
    CreditsRepository,
    LandingCreditsService,
    CreditsUserRequestUseCase,
    CreditsStrategy,
  ],
  exports: [CreditsRepository],
})
export class CreditsModule {}
