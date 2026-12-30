import { Inject, Injectable } from '@nestjs/common';

import {
  CreditListRowView,
  CREDITS_REPOSITORY,
  CreditsRepositoryPort,
} from '@/modules/credits/domain/ports/creditsRepository.port';

export interface PagedCreditsView {
  items: CreditListRowView[];
  pagination: { page: number; pageSize: number; total: number };
}

@Injectable()
export class ListCreditsUseCase {
  constructor(
    @Inject(CREDITS_REPOSITORY)
    private readonly credits: CreditsRepositoryPort,
  ) {}

  async execute(page = 1, pageSize = 10): Promise<PagedCreditsView> {
    const { items, total } = await this.credits.listPaginatedWithOrderCode(
      page,
      pageSize,
    );

    return {
      items,
      pagination: { page, pageSize, total },
    };
  }
}
