import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';

import { CancelPlanSubscriptionUseCase } from '@/modules/subscriptions/application/useCases/cancelPlanSubscription.useCase';
import { ListUserPlansUseCase } from '@/modules/subscriptions/application/useCases/listUserPlans.useCase';
import { MarkPlanPaidUseCase } from '@/modules/subscriptions/application/useCases/markPlanPaid.useCase';
import { MarkPlanPaidDto } from '@/modules/subscriptions/infrastructure/http/dto/markPlanPaid.dto';
import { SubscriptionIdParamDto } from '@/modules/subscriptions/infrastructure/http/dto/subscriptionIdParam.dto';
import { UserPlansPaginationQueryDto } from '@/modules/subscriptions/infrastructure/http/dto/userPlansPaginationQuery.dto';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';
import { GetAuth } from '@/Shared/Infrastructure/Decorator/Auth.decorator';
import { Roles } from '@/Shared/Infrastructure/Decorator/Roles.decorator';
import { JwtAuthGuard } from '@/Shared/Infrastructure/Jwt/Guards/JwtAuth.guard';
import { RolesGuard } from '@/Shared/Infrastructure/Jwt/Guards/Roles.guard';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRoleEnum.ADMIN)
@Controller('back-office')
export class BackOfficeSubscriptionsController {
  constructor(
    private readonly listUserPlans: ListUserPlansUseCase,
    private readonly markPlanPaid: MarkPlanPaidUseCase,
    private readonly cancelPlan: CancelPlanSubscriptionUseCase,
    private readonly i18n: I18nService,
  ) {}

  @Get('users/plan')
  async list(@Query() { page, pageSize }: UserPlansPaginationQueryDto) {
    return { data: await this.listUserPlans.execute(page, pageSize) };
  }

  @Put('user/plan/:id/paid')
  async paid(
    @GetAuth() auth: AuthDto,
    @Param() { id }: SubscriptionIdParamDto,
    @Body() { file }: MarkPlanPaidDto,
  ) {
    await this.markPlanPaid.execute({
      subscriptionId: id,
      actorId: String(auth._id),
      actor: {
        names: auth.names,
        lastNames: auth.lastNames,
        picture: auth.picturePath ?? null,
      },
      file,
    });

    return successResponse(this.i18n, 'message.updated');
  }

  @Put('user/plan/:id/cancel')
  async cancel(
    @GetAuth() auth: AuthDto,
    @Param() { id }: SubscriptionIdParamDto,
  ) {
    await this.cancelPlan.execute(id, String(auth._id), {
      names: auth.names,
      lastNames: auth.lastNames,
      picture: auth.picturePath ?? null,
    });

    return successResponse(this.i18n, 'message.updated');
  }
}
