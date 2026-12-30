import { Controller, Get } from '@nestjs/common';

import { ListAvailablePlansUseCase } from '@/modules/plans/application/useCases/listAvailablePlans.useCase';
import { Public } from '@/Shared/Infrastructure/Decorator/Public.decorator';

@Controller('landing')
export class LandingPlansController {
  constructor(private readonly listAvailable: ListAvailablePlansUseCase) {}

  @Public()
  @Get('plans/available')
  async available() {
    return this.listAvailable.execute();
  }
}
