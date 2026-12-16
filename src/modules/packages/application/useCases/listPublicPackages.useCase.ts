import { Inject, Injectable } from '@nestjs/common';

import {
  PublicPackageView,
  toPublicView,
} from '@/modules/packages/application/views/packageViews';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';

/** Catálogo público de paquetes (landing). */
@Injectable()
export class ListPublicPackagesUseCase {
  constructor(
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
  ) {}

  async execute(): Promise<PublicPackageView[]> {
    const all = await this.packages.findAllActive();
    return all.map(toPublicView);
  }
}
