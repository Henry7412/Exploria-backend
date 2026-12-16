import { BillingPeriodEnum } from '@/Shared/Infrastructure/Common/Enum/BillingPeriod.enum';
import { ClientEnum } from '@/Shared/Infrastructure/Common/Enum/Client.enum';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';

export interface PlanProps {
  id: string;
  name: PlanSubscriptionEnum;
  active: boolean;
  amount: number;
  client: ClientEnum;
  period: BillingPeriodEnum;
  duration: number;
  annual: boolean;
  coin: CoinTypesEnum;
  discount: number;
  credits: number;
}

export class PlanEntity {
  private constructor(private readonly props: PlanProps) {}

  static restore(props: PlanProps): PlanEntity {
    return new PlanEntity({ ...props });
  }

  calculatePrice(annual: boolean): number {
    return annual ? this.props.amount - this.props.discount : this.props.amount;
  }

  get id(): string {
    return this.props.id;
  }
  get name(): PlanSubscriptionEnum {
    return this.props.name;
  }
  get amount(): number {
    return this.props.amount;
  }
  get client(): ClientEnum {
    return this.props.client;
  }
  get period(): BillingPeriodEnum {
    return this.props.period;
  }
  get duration(): number {
    return this.props.duration;
  }
  get annual(): boolean {
    return this.props.annual;
  }
  get coin(): CoinTypesEnum {
    return this.props.coin;
  }
  get discount(): number {
    return this.props.discount;
  }
  get credits(): number {
    return this.props.credits;
  }

  toProps(): PlanProps {
    return { ...this.props };
  }
}
