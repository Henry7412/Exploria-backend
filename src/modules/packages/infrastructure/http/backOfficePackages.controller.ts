import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';

import { CreatePackageUseCase } from '@/modules/packages/application/useCases/createPackage.useCase';
import { DeletePackageUseCase } from '@/modules/packages/application/useCases/deletePackage.useCase';
import { DisablePackageUseCase } from '@/modules/packages/application/useCases/disablePackage.useCase';
import { GetPackageDetailUseCase } from '@/modules/packages/application/useCases/getPackageDetail.useCase';
import { ListAvailablePackagesUseCase } from '@/modules/packages/application/useCases/listAvailablePackages.useCase';
import { ListPackagesPagedUseCase } from '@/modules/packages/application/useCases/listPackagesPaged.useCase';
import { UpdatePackageUseCase } from '@/modules/packages/application/useCases/updatePackage.useCase';
import { toActor } from '@/modules/packages/infrastructure/http/actor.mapper';
import { DisablePackageDto } from '@/modules/packages/infrastructure/http/dto/disablePackage.dto';
import { PackageBodyDto } from '@/modules/packages/infrastructure/http/dto/packageBody.dto';
import { PackageIdParamDto } from '@/modules/packages/infrastructure/http/dto/packageIdParam.dto';
import { PackagePaginationQueryDto } from '@/modules/packages/infrastructure/http/dto/packagePaginationQuery.dto';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';
import { GetAuth } from '@/Shared/Infrastructure/Decorator/Auth.decorator';
import { Roles } from '@/Shared/Infrastructure/Decorator/Roles.decorator';
import { JwtAuthGuard } from '@/Shared/Infrastructure/Jwt/Guards/JwtAuth.guard';
import { RolesGuard } from '@/Shared/Infrastructure/Jwt/Guards/Roles.guard';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

/**
 * Administración de paquetes (backoffice).
 * Importante: `packages-list` y `packages/:id` conservan el orden original
 * de rutas.
 */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRoleEnum.ADMIN)
@Controller('back-office')
export class BackOfficePackagesController {
  constructor(
    private readonly listAvailable: ListAvailablePackagesUseCase,
    private readonly createPackage: CreatePackageUseCase,
    private readonly updatePackage: UpdatePackageUseCase,
    private readonly deletePackage: DeletePackageUseCase,
    private readonly disablePackage: DisablePackageUseCase,
    private readonly listPaged: ListPackagesPagedUseCase,
    private readonly getDetail: GetPackageDetailUseCase,
    private readonly i18n: I18nService,
  ) {}

  @Get('packages')
  async available() {
    return { data: await this.listAvailable.execute() };
  }

  @Post('packages')
  async create(@GetAuth() auth: AuthDto, @Body() body: PackageBodyDto) {
    await this.createPackage.execute(body, toActor(auth));
    return successResponse(this.i18n, 'message.created');
  }

  @Put('packages/:id')
  async update(
    @GetAuth() auth: AuthDto,
    @Param() { id }: PackageIdParamDto,
    @Body() body: PackageBodyDto,
  ) {
    await this.updatePackage.execute(id, body, toActor(auth));
    return successResponse(this.i18n, 'message.updated');
  }

  @Delete('packages/:id')
  async remove(@GetAuth() auth: AuthDto, @Param() { id }: PackageIdParamDto) {
    await this.deletePackage.execute(id, toActor(auth));
    return successResponse(this.i18n, 'message.deleted');
  }

  @Put('packages/:id/disable')
  async disable(
    @GetAuth() auth: AuthDto,
    @Param() { id }: PackageIdParamDto,
    @Body() { disable }: DisablePackageDto,
  ) {
    await this.disablePackage.execute(id, disable, toActor(auth));
    return successResponse(this.i18n, 'message.updated');
  }

  @Get('packages-list')
  async paged(@Query() { page, pageSize }: PackagePaginationQueryDto) {
    return { data: await this.listPaged.execute(page, pageSize) };
  }

  @Get('packages/:id')
  async detail(@Param() { id }: PackageIdParamDto) {
    return { data: await this.getDetail.execute(id) };
  }
}
