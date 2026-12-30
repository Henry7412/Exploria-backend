import { Inject, Injectable } from '@nestjs/common';

import { CREDIT_COSTS } from '@/modules/credits/domain/creditCosts';
import {
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
  UserCreditsBalance,
} from '@/modules/credits/domain/ports/creditsRepository.port';

export interface UserCreditsBalanceView extends UserCreditsBalance {
  costs: typeof CREDIT_COSTS;
}

@Injectable()
export class GetUserCreditsBalanceUseCase {
  constructor(
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
  ) {}

  async execute(userId: string): Promise<UserCreditsBalanceView> {
    const balance = await this.credits.getUserBalance(userId);
    return {
      ...balance,
      costs: CREDIT_COSTS,
    };
  }
}
