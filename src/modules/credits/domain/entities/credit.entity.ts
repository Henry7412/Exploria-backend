import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { CreditProvideEnum } from '@/Shared/Infrastructure/Common/Enum/CreditProvide.enum';
import { CreditStatusEnum } from '@/Shared/Infrastructure/Common/Enum/CreditStatus.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';

export interface CreditProps {
  id: string;
  userId: string | null;
  subscriptionId: string | null;
  packageId: string | null;
  quantity: number;
  provide: CreditProvideEnum;
  status: CreditStatusEnum;
  amount: number;
  file?: string;
  payment: PaymentStatusEnum | null;
  coin: CoinTypesEnum;
  orderCode?: string;
  active: boolean;
  createdAt: Date;
}

export interface CreateCreditInput {
  userId: string;
  subscriptionId?: string;
  packageId?: string;
  quantity: number;
  provide: CreditProvideEnum;
  status: CreditStatusEnum;
  active: boolean;
  amount: number;
  payment?: PaymentStatusEnum;
  orderCode?: string;
  createdAt: Date;
}

export interface CreditSaleLogInput {
  status: CreditStatusEnum;
  provide: CreditProvideEnum;
  quantity: number;
  createdAt: Date;
  createdBy: {
    names: string;
    lastNames: string;
    picture: string;
  };
}

export interface ConsumeCreditActor {
  _id: string | { toString(): string };
  names?: string;
  lastNames?: string;
  picturePath?: string;
}

export class CreditEntity {
  private constructor(private readonly props: CreditProps) {}

  static restore(props: CreditProps): CreditEntity {
    return new CreditEntity({ ...props });
  }

  get id(): string {
    return this.props.id;
  }
  get userId(): string | null {
    return this.props.userId;
  }
  get packageId(): string | null {
    return this.props.packageId;
  }
  get quantity(): number {
    return this.props.quantity;
  }
  get payment(): PaymentStatusEnum | null {
    return this.props.payment;
  }
  get active(): boolean {
    return this.props.active;
  }

  toProps(): CreditProps {
    return { ...this.props };
  }
}
