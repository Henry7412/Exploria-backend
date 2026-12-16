import { Controller, Get } from '@nestjs/common';

import { ListPublicPackagesUseCase } from '@/modules/packages/application/useCases/listPublicPackages.useCase';
import { Public } from '@/Shared/Infrastructure/Decorator/Public.decorator';

/** Catálogo público de paquetes (landing). */
@Controller('landing')
export class LandingPackagesController {
  constructor(private readonly listPublic: ListPublicPackagesUseCase) {}

  @Public()
  @Get('packages/list')
  async list() {
    return { items: await this.listPublic.execute() };
  }
}
