import { CancelCreditUseCase } from '@/modules/credits/application/useCases/cancelCredit.useCase';
import { GetCreditDetailUseCase } from '@/modules/credits/application/useCases/getCreditDetail.useCase';
import { GetUserCreditsBalanceUseCase } from '@/modules/credits/application/useCases/getUserCreditsBalance.useCase';
import { MarkCreditPaidUseCase } from '@/modules/credits/application/useCases/markCreditPaid.useCase';
import { RequestUserCreditsUseCase } from '@/modules/credits/application/useCases/requestUserCredits.useCase';
import { CREDIT_COSTS } from '@/modules/credits/domain/creditCosts';
import {
  CreateCreditInput,
  CreditEntity,
  CreditSaleLogInput,
} from '@/modules/credits/domain/entities/credit.entity';
import {
  CreditNotFoundError,
  CreditPackageNotFoundError,
  CreditValidationNotFoundError,
} from '@/modules/credits/domain/errors/credit.errors';
import {
  CreditDetailView,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';
import { CreateNotificationsUseCase } from '@/modules/notifications/application/useCases/createNotifications.useCase';
import { NotificationEntity } from '@/modules/notifications/domain/entities/notification.entity';
import { NotificationsRepositoryPort } from '@/modules/notifications/domain/ports/notificationsRepository.port';
import { PackageEntity } from '@/modules/packages/domain/entities/package.entity';
import { PackagesRepositoryPort } from '@/modules/packages/domain/ports/packagesRepository.port';
import { UserEntity } from '@/modules/users/domain/entities/user.entity';
import { UsersRepositoryPort } from '@/modules/users/domain/ports/usersRepository.port';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

class InMemoryCredits implements CreditsRepositoryPort {
  private seq = 0;
  readonly items = new Map<string, CreditEntity>();
  readonly logs: Array<{ creditId: string; log: CreditSaleLogInput }> = [];

  generateOrderCode() {
    return Promise.resolve(String(this.seq + 1).padStart(6, '0'));
  }
  create(input: CreateCreditInput) {
    const id = `c${++this.seq}`;
    const entity = CreditEntity.restore({
      id,
      userId: input.userId,
      subscriptionId: input.subscriptionId ?? null,
      packageId: input.packageId ?? null,
      quantity: input.quantity,
      provide: input.provide,
      status: input.status,
      amount: input.amount,
      payment: input.payment ?? null,
      coin: CoinTypesEnum.PEN,
      orderCode: input.orderCode,
      active: input.active,
      createdAt: input.createdAt,
    });
    this.items.set(id, entity);
    return Promise.resolve(entity);
  }
  appendSaleLog(creditId: string, log: CreditSaleLogInput) {
    this.logs.push({ creditId, log });
    return Promise.resolve();
  }
  markPayment(
    creditId: string,
    payment: PaymentStatusEnum,
    active: boolean,
    file?: string,
  ) {
    const existing = this.items.get(creditId);
    if (!existing) return Promise.resolve(null);
    const updated = CreditEntity.restore({
      ...existing.toProps(),
      payment,
      active,
      ...(file ? { file } : {}),
    });
    this.items.set(creditId, updated);
    return Promise.resolve(updated);
  }
  findDetailById(creditId: string): Promise<CreditDetailView | null> {
    const existing = this.items.get(creditId);
    if (!existing) return Promise.resolve(null);
    const p = existing.toProps();
    return Promise.resolve({
      credit: {
        _id: p.id,
        quantity: p.quantity,
        provide: p.provide,
        status: p.status,
        coin: p.coin,
        amount: p.amount,
        file: p.file,
        payment: p.payment,
      },
      user: null,
      package: null,
    });
  }
  listPaginatedWithOrderCode() {
    return Promise.resolve({ items: [], total: 0 });
  }
  getUserBalance(userId: string) {
    let availableCredits = 0;
    let pendingCredits = 0;
    for (const c of this.items.values()) {
      if (c.userId !== userId || c.quantity <= 0) continue;
      if (c.payment === PaymentStatusEnum.REQUESTED) {
        pendingCredits += c.quantity;
      } else if (
        c.active &&
        (c.payment === PaymentStatusEnum.PAID || c.payment === null)
      ) {
        availableCredits += c.quantity;
      }
    }
    return Promise.resolve({ availableCredits, pendingCredits });
  }
  hasAvailableCredits(userId: string, quantity: number) {
    return this.getUserBalance(userId).then(
      (b) => b.availableCredits >= quantity,
    );
  }
  consumeCreditDynamic(): Promise<CreditEntity> {
    throw new Error('not tested here');
  }
}

const samplePkg = PackageEntity.restore({
  id: 'pkg1',
  name: 'EXPLORER',
  credits: 125,
  amount: 10,
  coin: CoinTypesEnum.PEN,
  active: true,
  disable: false,
  createdAt: new Date(),
  updatedAt: null,
  deletedAt: null,
  createdBy: null,
  updatedBy: null,
  deletedBy: null,
});

const sampleUser = UserEntity.restore({
  id: 'u1',
  names: 'Ana',
  lastNames: 'Lopez',
  zipCode: '+51',
  phoneNumber: null,
  email: 'ana@test.com',
  password: null,
  picture: null,
  dateOfBirth: null,
  nationalityId: null,
  planId: null,
  subscriptionId: null,
  interest: [],
  jobTitle: null,
  hobbies: null,
  languages: [],
  aboutMe: null,
  funFact: null,
  favoriteFoods: null,
  medicalConsiderations: null,
  voiceTones: [],
  perspectives: [],
  active: true,
  createdAt: new Date(),
  updatedAt: null,
});

const fakePackages = {
  findActiveById: (id: string) =>
    Promise.resolve(id === 'pkg1' ? samplePkg : null),
} as unknown as PackagesRepositoryPort;

const fakeUsers = {
  findActiveById: (id: string) =>
    Promise.resolve(id === 'u1' ? sampleUser : null),
} as unknown as UsersRepositoryPort;

class SpyNotifs implements NotificationsRepositoryPort {
  saved: NotificationEntity[] = [];
  saveMany(n: NotificationEntity[]) {
    this.saved.push(...n);
    return Promise.resolve();
  }
}

describe('credits use cases', () => {
  it('solicita créditos de un paquete, registra log y notifica', async () => {
    const credits = new InMemoryCredits();
    const notifs = new SpyNotifs();
    const request = new RequestUserCreditsUseCase(
      credits,
      fakePackages,
      fakeUsers,
      new CreateNotificationsUseCase(notifs),
    );

    const res = await request.execute('u1', 'pkg1');
    expect(res.orderCode).toBe('000001');
    expect(credits.items.get('c1')?.active).toBe(false);
    expect(credits.logs).toHaveLength(1);
    expect(notifs.saved).toHaveLength(1);

    await expect(request.execute('u1', 'missing')).rejects.toBeInstanceOf(
      CreditPackageNotFoundError,
    );
  });

  it('aprueba pago, cancela y consulta detalle', async () => {
    const credits = new InMemoryCredits();
    const notifs = new SpyNotifs();
    const createNotifs = new CreateNotificationsUseCase(notifs);

    await new RequestUserCreditsUseCase(
      credits,
      fakePackages,
      fakeUsers,
      createNotifs,
    ).execute('u1', 'pkg1');

    const markPaid = new MarkCreditPaidUseCase(
      credits,
      fakeUsers,
      fakePackages,
      createNotifs,
    );
    await markPaid.execute('c1', 'voucher.pdf');
    expect(credits.items.get('c1')?.active).toBe(true);
    expect(credits.items.get('c1')?.payment).toBe(PaymentStatusEnum.PAID);

    await expect(markPaid.execute('nope')).rejects.toBeInstanceOf(
      CreditValidationNotFoundError,
    );

    await new CancelCreditUseCase(
      credits,
      fakeUsers,
      fakePackages,
      createNotifs,
    ).execute('c1');
    expect(credits.items.get('c1')?.active).toBe(false);
    expect(credits.items.get('c1')?.payment).toBe(PaymentStatusEnum.CANCELED);

    const detail = await new GetCreditDetailUseCase(credits).execute('c1');
    expect(detail.credit._id).toBe('c1');
    await expect(
      new GetCreditDetailUseCase(credits).execute('nope'),
    ).rejects.toBeInstanceOf(CreditNotFoundError);
  });

  it('calcula saldo disponible separando créditos pendientes y cancelados', async () => {
    const credits = new InMemoryCredits();
    const notifs = new SpyNotifs();
    const createNotifs = new CreateNotificationsUseCase(notifs);

    await new RequestUserCreditsUseCase(
      credits,
      fakePackages,
      fakeUsers,
      createNotifs,
    ).execute('u1', 'pkg1');

    const getBalance = new GetUserCreditsBalanceUseCase(credits);
    const beforePaid = await getBalance.execute('u1');
    expect(beforePaid.availableCredits).toBe(0);
    expect(beforePaid.pendingCredits).toBe(125);
    expect(beforePaid.costs).toEqual(CREDIT_COSTS);

    await new MarkCreditPaidUseCase(
      credits,
      fakeUsers,
      fakePackages,
      createNotifs,
    ).execute('c1');

    const afterPaid = await getBalance.execute('u1');
    expect(afterPaid.availableCredits).toBe(125);
    expect(afterPaid.pendingCredits).toBe(0);
  });
});
