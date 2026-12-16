import { Inject, Injectable } from '@nestjs/common';

import {
  CreditPackageNotFoundError,
  CreditValidationNotFoundError,
} from '@/modules/credits/domain/errors/credit.errors';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { NotificationTypesEnum } from '@/Shared/Domain/Enums/notificationTypes.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

@Injectable()
export class MarkCreditPaidUseCase {
  constructor(
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
    private readonly createNotifications: CreateNotificationsUseCase,
  ) {}

  async execute(creditId: string, file?: string): Promise<void> {
    const updated = await this.credits.markPayment(
      creditId,
      PaymentStatusEnum.PAID,
      true,
      file,
    );
    if (!updated) throw new CreditValidationNotFoundError();
    if (!updated.packageId) throw new CreditPackageNotFoundError();

    const user = updated.userId
      ? await this.users.findActiveById(updated.userId)
      : null;
    const pkg = await this.packages.findActiveById(updated.packageId);

    if (user && pkg) {
      await this.createNotifications.execute([
        {
          type: NotificationTypesEnum.CONFIRMED_CREDIT_PURCHASE,
          userId: user.id,
          message: `Se te han acreditado ${pkg.credits} créditos en tu cuenta.`,
          createdBy: {
            names: user.names,
            lastNames: user.lastNames,
            picture: user.picture ?? '',
          },
        },
      ]);
    }
  }
}
