import { Inject, Injectable } from '@nestjs/common';

import { CreditPackageNotFoundError } from '@/modules/credits/domain/errors/credit.errors';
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
import { CreditProvideEnum } from '@/Shared/Infrastructure/Common/Enum/CreditProvide.enum';
import { CreditStatusEnum } from '@/Shared/Infrastructure/Common/Enum/CreditStatus.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

@Injectable()
export class RequestUserCreditsUseCase {
  constructor(
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
    private readonly createNotifications: CreateNotificationsUseCase,
  ) {}

  async execute(
    userId: string,
    packageId?: string,
  ): Promise<{ orderCode: string }> {
    if (!packageId) throw new CreditPackageNotFoundError();

    const pkg = await this.packages.findActiveById(packageId);
    if (!pkg || !pkg.id) throw new CreditPackageNotFoundError();

    const now = new Date();
    const orderCode = await this.credits.generateOrderCode();

    const credit = await this.credits.create({
      userId,
      packageId: pkg.id,
      quantity: pkg.credits,
      provide: CreditProvideEnum.SALE,
      status: CreditStatusEnum.CREDITED,
      active: false,
      amount: pkg.amount,
      payment: PaymentStatusEnum.REQUESTED,
      orderCode,
      createdAt: now,
    });

    const user = await this.users.findActiveById(userId);

    await this.credits.appendSaleLog(credit.id, {
      status: CreditStatusEnum.CREDITED,
      provide: CreditProvideEnum.SALE,
      quantity: pkg.credits,
      createdAt: now,
      createdBy: {
        names: user?.names ?? '',
        lastNames: user?.lastNames ?? '',
        picture: user?.picture ?? '',
      },
    });

    if (user) {
      await this.createNotifications.execute([
        {
          type: NotificationTypesEnum.CREDIT_PURCHASE_REQUESTED,
          userId: user.id,
          message: `Tu solicitud de compra por ${pkg.credits} créditos (orden ${orderCode}) fue registrada y está pendiente de confirmación.`,
          createdBy: {
            names: user.names,
            lastNames: user.lastNames,
            picture: user.picture ?? '',
          },
        },
      ]);
    }

    return { orderCode };
  }
}
