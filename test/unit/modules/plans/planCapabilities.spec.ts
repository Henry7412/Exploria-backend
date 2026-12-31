import { resolvePlanCapabilities } from '@/modules/plans/domain/planCapabilities';
import { PlanSubscriptionEnum } from '@/Shared/Infrastructure/Common/Enum/PlanSubscription.enum';

describe('planCapabilities (Modelo B — Freemium por niveles)', () => {
  it('asigna Plan Gratuito (solo texto) cuando no hay plan o el valor es desconocido', () => {
    expect(resolvePlanCapabilities(null)).toEqual({
      planName: 'PLAN_FREE',
      planLabel: 'Plan Gratuito',
      canUseText: true,
      canUseVoice: false,
      canUseImages: false,
      expiresAt: null,
    });

    expect(resolvePlanCapabilities('UNKNOWN')).toMatchObject({
      planName: 'PLAN_FREE',
      canUseText: true,
      canUseVoice: false,
      canUseImages: false,
    });
  });

  it('habilita texto + voz (sin imágenes) en Plan Semanal', () => {
    const exp = new Date('2026-12-31T23:59:59Z');
    expect(
      resolvePlanCapabilities(PlanSubscriptionEnum.PLAN_WEEKLY, exp),
    ).toEqual({
      planName: 'PLAN_WEEKLY',
      planLabel: 'Plan Semanal',
      canUseText: true,
      canUseVoice: true,
      canUseImages: false,
      expiresAt: exp,
    });
  });

  it('habilita texto + voz + imágenes en Plan Mensual', () => {
    const exp = new Date('2027-01-31T23:59:59Z');
    expect(
      resolvePlanCapabilities(PlanSubscriptionEnum.PLAN_MONTHLY, exp),
    ).toEqual({
      planName: 'PLAN_MONTHLY',
      planLabel: 'Plan Mensual',
      canUseText: true,
      canUseVoice: true,
      canUseImages: true,
      expiresAt: exp,
    });
  });
});
