import { Inject, Injectable } from '@nestjs/common';

import {
  Actor,
  PackageData,
} from '@/modules/packages/domain/entities/package.entity';
import { PackageNotFoundError } from '@/modules/packages/domain/errors/packageNotFound.error';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';

@Injectable()
export class UpdatePackageUseCase {
  constructor(
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
  ) {}

  async execute(id: string, data: PackageData, actor: Actor): Promise<void> {
    const pkg = await this.packages.findActiveById(id);
    if (!pkg) throw new PackageNotFoundError();

    pkg.update(data, actor);
    await this.packages.save(pkg);
  }
}
