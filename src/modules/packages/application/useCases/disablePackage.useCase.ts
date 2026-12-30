import { Inject, Injectable } from '@nestjs/common';

import { Actor } from '@/modules/packages/domain/entities/package.entity';
import { PackageNotFoundError } from '@/modules/packages/domain/errors/packageNotFound.error';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';

@Injectable()
export class DisablePackageUseCase {
  constructor(
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
  ) {}

  async execute(id: string, disable: boolean, actor: Actor): Promise<void> {
    const pkg = await this.packages.findActiveById(id);
    if (!pkg) throw new PackageNotFoundError();

    pkg.setDisabled(disable, actor);
    await this.packages.save(pkg);
  }
}
