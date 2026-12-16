import { Inject, Injectable } from '@nestjs/common';

import { CreditNotFoundError } from '@/modules/credits/domain/errors/credit.errors';
import {
  CreditDetailView,
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';

@Injectable()
export class GetCreditDetailUseCase {
  constructor(
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
  ) {}

  async execute(creditId: string): Promise<CreditDetailView> {
    const detail = await this.credits.findDetailById(creditId);
    if (!detail) throw new CreditNotFoundError();

    return detail;
  }
}
