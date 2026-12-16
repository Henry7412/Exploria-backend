import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CreatePackageUseCase } from '@/modules/packages/application/useCases/createPackage.useCase';
import { DeletePackageUseCase } from '@/modules/packages/application/useCases/deletePackage.useCase';
import { DisablePackageUseCase } from '@/modules/packages/application/useCases/disablePackage.useCase';
import { GetPackageDetailUseCase } from '@/modules/packages/application/useCases/getPackageDetail.useCase';
import { ListAvailablePackagesUseCase } from '@/modules/packages/application/useCases/listAvailablePackages.useCase';
import { ListPackagesPagedUseCase } from '@/modules/packages/application/useCases/listPackagesPaged.useCase';
import { ListPublicPackagesUseCase } from '@/modules/packages/application/useCases/listPublicPackages.useCase';
import { UpdatePackageUseCase } from '@/modules/packages/application/useCases/updatePackage.useCase';
import { PACKAGES_REPOSITORY } from '@/modules/packages/domain/ports/packagesRepository.port';
import { MongoPackagesRepository } from '@/modules/packages/infrastructure/persistence/mongoPackages.repository';
import { PackagesSchema } from '@/modules/packages/infrastructure/persistence/packages.schema';
import { BackOfficePackagesController } from '@/modules/packages/infrastructure/http/backOfficePackages.controller';
import { LandingPackagesController } from '@/modules/packages/infrastructure/http/landingPackages.controller';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'Packages', schema: PackagesSchema }]),
  ],
  controllers: [BackOfficePackagesController, LandingPackagesController],
  providers: [
    CreatePackageUseCase,
    UpdatePackageUseCase,
    DeletePackageUseCase,
    DisablePackageUseCase,
    ListAvailablePackagesUseCase,
    ListPackagesPagedUseCase,
    GetPackageDetailUseCase,
    ListPublicPackagesUseCase,
    { provide: PACKAGES_REPOSITORY, useClass: MongoPackagesRepository },
  ],
  // Otros módulos consumen el puerto, nunca la implementación de Mongo.
  exports: [PACKAGES_REPOSITORY],
})
export class PackagesModule {}
