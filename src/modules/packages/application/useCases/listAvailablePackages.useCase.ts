import { Inject, Injectable } from '@nestjs/common';

import {
  PackageSummaryView,
  toSummaryView,
} from '@/modules/packages/application/views/packageViews';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';

/** Paquetes que se pueden ofrecer (activos y no deshabilitados). */
@Injectable()
export class ListAvailablePackagesUseCase {
  constructor(
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
  ) {}

  async execute(): Promise<PackageSummaryView[]> {
    const available = await this.packages.findAvailable();
    return available.map(toSummaryView);
  }
}
