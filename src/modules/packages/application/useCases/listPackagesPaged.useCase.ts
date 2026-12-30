import { Inject, Injectable } from '@nestjs/common';

import {
  PackageListItemView,
  toListItemView,
} from '@/modules/packages/application/views/packageViews';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';

export interface PagedPackagesView {
  items: PackageListItemView[];
  pagination: { page: number; pageSize: number; total: number };
}

@Injectable()
export class ListPackagesPagedUseCase {
  constructor(
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
  ) {}

  async execute(page = 1, pageSize = 10): Promise<PagedPackagesView> {
    const { items, total } = await this.packages.findActivePaged(
      page,
      pageSize,
    );

    return {
      items: items.map(toListItemView),
      pagination: { page, pageSize, total },
    };
  }
}
