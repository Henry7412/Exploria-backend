import { Inject, Injectable } from '@nestjs/common';

import {
  SUBSCRIPTIONS_REPOSITORY,
  SubscriptionsRepositoryPort,
  UserPlanRowView,
} from '@/modules/subscriptions/domain/ports/subscriptionsRepository.port';

export interface PagedUserPlansView {
  items: UserPlanRowView[];
  pagination: { page: number; pageSize: number; total: number };
}

@Injectable()
export class ListUserPlansUseCase {
  constructor(
    @Inject(SUBSCRIPTIONS_REPOSITORY)
    private readonly subscriptions: SubscriptionsRepositoryPort,
  ) {}

  async execute(page = 1, pageSize = 10): Promise<PagedUserPlansView> {
    const { data, total } = await this.subscriptions.listPaginatedUserPlans(
      page,
      pageSize,
    );

    return {
      items: data,
      pagination: { page, pageSize, total },
    };
  }
}
