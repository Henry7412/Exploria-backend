import { Inject, Injectable } from '@nestjs/common';

import {
  Actor,
  PackageData,
  PackageEntity,
} from '@/modules/packages/domain/entities/package.entity';
import {
  PACKAGES_REPOSITORY,
  PackagesRepositoryPort,
} from '@/modules/packages/domain/ports/packagesRepository.port';

@Injectable()
export class CreatePackageUseCase {
  constructor(
    @Inject(PACKAGES_REPOSITORY)
    private readonly packages: PackagesRepositoryPort,
  ) {}

  async execute(data: PackageData, actor: Actor): Promise<void> {
    await this.packages.save(PackageEntity.create(data, actor));
  }
}
