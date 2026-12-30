const USER_PLAN_LEVELS: Record<string, number> = {
  PLAN_FREE: 1,
  PLAN_WEEKLY: 2,
  PLAN_MONTHLY: 3,
};

const BUSINESS_PLAN_LEVELS: Record<string, number> = {
  PLAN_FREE: 1,
  PLAN_ENTREPRENEUR: 2,
  PLAN_PREMIUM: 3,
};

export function getUserPlanLevel(planName?: string): number {
  return planName ? (USER_PLAN_LEVELS[planName] ?? 0) : 0;
}

export function getBusinessPlanLevel(planName?: string): number {
  return planName ? (BUSINESS_PLAN_LEVELS[planName] ?? 0) : 0;
}
