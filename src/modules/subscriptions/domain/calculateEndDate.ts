import * as dayjs from 'dayjs';

import { BillingPeriodEnum } from '@/Shared/Infrastructure/Common/Enum/BillingPeriod.enum';

export function calculateEndDate(
  plan: { duration: number; period: BillingPeriodEnum },
  fromDate: Date,
): Date | null {
  if (!plan.duration) return null;

  let date = dayjs(fromDate);
  if (plan.period === BillingPeriodEnum.MONTHLY) {
    date = date.add(plan.duration, 'month');
  } else if (plan.period === BillingPeriodEnum.WEEKLY) {
    date = date.add(plan.duration, 'week');
  }

  return date.toDate();
}
