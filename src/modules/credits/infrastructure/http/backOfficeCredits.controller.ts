import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';

import { CancelCreditUseCase } from '@/modules/credits/application/useCases/cancelCredit.useCase';
import { GetCreditDetailUseCase } from '@/modules/credits/application/useCases/getCreditDetail.useCase';
import { GrantUserCreditsUseCase } from '@/modules/credits/application/useCases/grantUserCredits.useCase';
import { ListCreditsUseCase } from '@/modules/credits/application/useCases/listCredits.useCase';
import { MarkCreditPaidUseCase } from '@/modules/credits/application/useCases/markCreditPaid.useCase';
import { CreditIdParamDto } from '@/modules/credits/infrastructure/http/dto/creditIdParam.dto';
import { CreditPaginationQueryDto } from '@/modules/credits/infrastructure/http/dto/creditPaginationQuery.dto';
import { GrantUserCreditsDto } from '@/modules/credits/infrastructure/http/dto/grantUserCredits.dto';
import { MarkCreditPaidDto } from '@/modules/credits/infrastructure/http/dto/markCreditPaid.dto';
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
export class BackOfficeCreditsController {
  constructor(
    private readonly listCredits: ListCreditsUseCase,
    private readonly getDetail: GetCreditDetailUseCase,
    private readonly markPaid: MarkCreditPaidUseCase,
    private readonly cancelCredit: CancelCreditUseCase,
    private readonly grantCredits: GrantUserCreditsUseCase,
    private readonly i18n: I18nService,
  ) {}

  @Get('credits')
  async list(@Query() { page, pageSize }: CreditPaginationQueryDto) {
    return { data: await this.listCredits.execute(page, pageSize) };
  }

  @Get('credits/:id/detail')
  async detail(@Param() { id }: CreditIdParamDto) {
    return { data: await this.getDetail.execute(id) };
  }

  @Put('credit/:id/paid')
  async paid(
    @Param() { id }: CreditIdParamDto,
    @Body() { file }: MarkCreditPaidDto,
  ) {
    await this.markPaid.execute(id, file);
    return successResponse(this.i18n, 'message.updated');
  }

  @Put('credit/:id/cancel')
  async cancel(@Param() { id }: CreditIdParamDto) {
    await this.cancelCredit.execute(id);
    return successResponse(this.i18n, 'message.updated');
  }

  @Post('credit/grant')
  async grant(@GetAuth() auth: AuthDto, @Body() body: GrantUserCreditsDto) {
    const data = await this.grantCredits.execute({
      userId: body.userId,
      quantity: body.quantity,
      actor: {
        names: auth.names ?? 'Admin',
        lastNames: auth.lastNames ?? '',
        picture: auth.picturePath ?? '',
      },
    });
    return successResponse(this.i18n, 'message.created', data);
  }
}
