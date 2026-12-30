import { Inject, Injectable } from '@nestjs/common';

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
export class CancelCreditUseCase {
  constructor(
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
    private readonly createNotifications: CreateNotificationsUseCase,
  ) {}

  async execute(creditId: string): Promise<void> {
    const updated = await this.credits.markPayment(
      creditId,
      PaymentStatusEnum.CANCELED,
      false,
    );
    if (!updated) return;

    const user = updated.userId
      ? await this.users.findActiveById(updated.userId)
      : null;
    const pkg = updated.packageId
      ? await this.packages.findActiveById(updated.packageId)
      : null;

    if (user && pkg) {
      await this.createNotifications.execute([
        {
          type: NotificationTypesEnum.CREDIT_PURCHASE_CANCELLED,
          userId: user.id,
          message: `Tu solicitud de compra por ${pkg.credits} créditos fue cancelada.`,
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
