import { Inject, Injectable } from '@nestjs/common';

import {
  AdminUserRowView,
  ListUsersAdminParams,
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

export interface PagedAdminUsersView {
  items: AdminUserRowView[];
  pagination: { page: number; pageSize: number; total: number };
}

@Injectable()
export class ListUsersAdminUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(params: ListUsersAdminParams): Promise<PagedAdminUsersView> {
    const page = Math.max(1, params.page || 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize || 10));

    if (!this.users.listPaginatedForAdmin) {
      return { items: [], pagination: { page, pageSize, total: 0 } };
    }

    const { items, total } = await this.users.listPaginatedForAdmin({
      ...params,
      page,
      pageSize,
    });

    return {
      items,
      pagination: { page, pageSize, total },
    };
  }
}
