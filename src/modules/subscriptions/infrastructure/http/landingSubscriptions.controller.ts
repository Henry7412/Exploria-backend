import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';

import { GetUserCapabilitiesUseCase } from '@/modules/subscriptions/application/useCases/getUserCapabilities.useCase';
import { RequestPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/requestPlanSubscription.useCase';
import { RequestPlanSubscriptionDto } from '@/modules/subscriptions/infrastructure/http/dto/requestPlanSubscription.dto';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';
import { GetAuth } from '@/Shared/Infrastructure/Decorator/Auth.decorator';
import { JwtAuthGuard } from '@/Shared/Infrastructure/Jwt/Guards/JwtAuth.guard';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

@Controller('landing')
export class LandingSubscriptionsController {
  constructor(
    private readonly requestPlan: RequestPlanSubscriptionUseCase,
    private readonly getCapabilities: GetUserCapabilitiesUseCase,
    private readonly i18n: I18nService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('plan/me')
  async myPlan(@GetAuth() auth: AuthDto) {
    const response = await this.getCapabilities.execute(String(auth._id));
    return successResponse(this.i18n, 'message.found', response);
  }

  @UseGuards(JwtAuthGuard)
  @Post('plan/user/request')
  async request(
    @GetAuth() auth: AuthDto,
    @Body() body: RequestPlanSubscriptionDto,
  ) {
    const response = await this.requestPlan.execute({
      userId: String(auth._id),
      planId: body.plan,
      annual: body.annual,
      actor: {
        names: auth.names,
        lastNames: auth.lastNames,
        picture: auth.picturePath ?? null,
      },
    });

    return successResponse(this.i18n, 'message.updated', response);
  }
}
