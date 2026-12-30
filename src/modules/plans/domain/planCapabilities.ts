import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';

export type EffectivePlanName = 'PLAN_FREE' | 'PLAN_WEEKLY' | 'PLAN_MONTHLY';

export interface PlanCapabilities {
  planName: EffectivePlanName;
  planLabel: string;
  canUseText: boolean;
  canUseVoice: boolean;
  canUseImages: boolean;
  expiresAt: Date | null;
}

export function resolvePlanCapabilities(
  rawPlanName?: PlanSubscriptionEnum | string | null,
  expiresAt?: Date | null,
): PlanCapabilities {
  const normalized = String(rawPlanName ?? '')
    .trim()
    .toUpperCase();

  if (normalized === 'PLAN_MONTHLY') {
    return {
      planName: 'PLAN_MONTHLY',
      planLabel: 'Plan Mensual',
      canUseText: true,
      canUseVoice: true,
      canUseImages: true,
      expiresAt: expiresAt ?? null,
    };
  }

  if (normalized === 'PLAN_WEEKLY') {
    return {
      planName: 'PLAN_WEEKLY',
      planLabel: 'Plan Semanal',
      canUseText: true,
      canUseVoice: true,
      canUseImages: false,
      expiresAt: expiresAt ?? null,
    };
  }

  return {
    planName: 'PLAN_FREE',
    planLabel: 'Plan Gratuito',
    canUseText: true,
    canUseVoice: false,
    canUseImages: false,
    expiresAt: null,
  };
}
