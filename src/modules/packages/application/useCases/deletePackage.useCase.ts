import { Inject, Injectable } from '@nestjs/common';

import { Actor } from '@/modules/packages/domain/entities/package.entity';
import { PackageNotFoundError } from '@/modules/packages/domain/errors/packageNotFound.error';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';

@Injectable()
export class DeletePackageUseCase {
  constructor(
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
  ) {}

  async execute(id: string, actor: Actor): Promise<void> {
    const pkg = await this.packages.findActiveById(id);
    if (!pkg) throw new PackageNotFoundError();

    pkg.softDelete(actor);
    await this.packages.save(pkg);
  }
}
