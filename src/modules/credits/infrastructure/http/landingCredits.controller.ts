import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';

import { GetUserCreditsBalanceUseCase } from '@/modules/credits/application/useCases/getUserCreditsBalance.useCase';
import { RequestUserCreditsUseCase } from '@/modules/credits/application/useCases/requestUserCredits.useCase';
import { RequestCreditsDto } from '@/modules/credits/infrastructure/http/dto/requestCredits.dto';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';
import { GetAuth } from '@/Shared/Infrastructure/Decorator/Auth.decorator';
import { JwtAuthGuard } from '@/Shared/Infrastructure/Jwt/Guards/JwtAuth.guard';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

@Controller('landing')
export class LandingCreditsController {
  constructor(
    private readonly requestCredits: RequestUserCreditsUseCase,
    private readonly getBalance: GetUserCreditsBalanceUseCase,
    private readonly i18n: I18nService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('credits/balance')
  async balance(@GetAuth() auth: AuthDto) {
    const response = await this.getBalance.execute(String(auth._id));
    return successResponse(this.i18n, 'message.found', response);
  }

  @UseGuards(JwtAuthGuard)
  @Post('credits/request')
  async request(@GetAuth() auth: AuthDto, @Body() body: RequestCreditsDto) {
    const response = await this.requestCredits.execute(
      String(auth._id),
      body.package,
    );
    return successResponse(this.i18n, 'message.updated', response);
  }
}
