import { Inject, Injectable } from '@nestjs/common';

import {
  PackageDetailView,
  toDetailView,
} from '@/modules/packages/application/views/packageViews';
import { PackageNotFoundError } from '@/modules/packages/domain/errors/packageNotFound.error';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';

@Injectable()
export class GetPackageDetailUseCase {
  constructor(
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
  ) {}

  async execute(id: string): Promise<PackageDetailView> {
    const pkg = await this.packages.findActiveById(id);
    if (!pkg) throw new PackageNotFoundError();

    return toDetailView(pkg);
  }
}
