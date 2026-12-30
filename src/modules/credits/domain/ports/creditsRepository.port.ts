import {
  ConsumeCreditActor,
  CreateCreditInput,
  CreditEntity,
  CreditSaleLogInput,
} from '@/modules/credits/domain/entities/credit.entity';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { CreditProvideEnum } from '@/Shared/Infrastructure/Common/Enum/CreditProvide.enum';
import { CreditStatusEnum } from '@/Shared/Infrastructure/Common/Enum/CreditStatus.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

export const CREDITS_REPOSITORY = Symbol('CREDITS_REPOSITORY');

export interface CreditListRowView {
  user: { _id: string; names: string; lastNames: string };
  credit: {
    creditId: string;
    quantity: number;
    createdAt: Date;
    updatedAt: Date | null;
    payment: PaymentStatusEnum | null;
    orderCode: string;
  };
  package: { name?: string };
}

export interface CreditDetailView {
  credit: {
    _id: string;
    quantity: number;
    provide: CreditProvideEnum;
    status: CreditStatusEnum;
    coin: CoinTypesEnum;
    amount: number;
    file?: string;
    payment: PaymentStatusEnum | null;
  };
  user: { _id: string; names: string; lastNames: string } | null;
  package: { _id: string; name: string } | null;
}

export interface UserCreditsBalance {
  availableCredits: number;
  pendingCredits: number;
}

export interface CreditsRepositoryPort {
  generateOrderCode(): Promise<string>;
  create(input: CreateCreditInput): Promise<CreditEntity>;
  appendSaleLog(creditId: string, log: CreditSaleLogInput): Promise<void>;
  markPayment(
    creditId: string,
    payment: PaymentStatusEnum,
    active: boolean,
    file?: string,
  ): Promise<CreditEntity | null>;
  findDetailById(creditId: string): Promise<CreditDetailView | null>;
  listPaginatedWithOrderCode(
    page: number,
    pageSize: number,
  ): Promise<{ items: CreditListRowView[]; total: number }>;
  getUserBalance(userId: string): Promise<UserCreditsBalance>;
  hasAvailableCredits(userId: string, quantity: number): Promise<boolean>;
  consumeCreditDynamic(
    actor: ConsumeCreditActor,
    quantity?: number,
  ): Promise<CreditEntity>;
  activateBySubscriptionId?(subscriptionId: string): Promise<void>;
  cancelBySubscriptionId?(subscriptionId: string): Promise<void>;
}
