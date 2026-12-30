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

import { ListUsersAdminUseCase } from '@/modules/users/application/useCases/listUsersAdmin.useCase';
import { UpdateUserRoleUseCase } from '@/modules/users/application/useCases/updateUserRole.useCase';
import { UpdateUserStatusUseCase } from '@/modules/users/application/useCases/updateUserStatus.useCase';
import {
  BackOfficeUserIdParamDto,
  ListUsersAdminQueryDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from '@/modules/users/infrastructure/http/dto/backOfficeUsers.dto';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';
import { GetAuth } from '@/Shared/Infrastructure/Decorator/Auth.decorator';
import { Roles } from '@/Shared/Infrastructure/Decorator/Roles.decorator';
import { JwtAuthGuard } from '@/Shared/Infrastructure/Jwt/Guards/JwtAuth.guard';
import { RolesGuard } from '@/Shared/Infrastructure/Jwt/Guards/Roles.guard';
import { successResponse } from '@/Shared/Infrastructure/Response/Response.json';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRoleEnum.ADMIN)
@Controller('back-office/users')
export class BackOfficeUsersController {
  constructor(
    private readonly listUsersAdmin: ListUsersAdminUseCase,
    private readonly updateUserRole: UpdateUserRoleUseCase,
    private readonly updateUserStatus: UpdateUserStatusUseCase,
    private readonly i18n: I18nService,
  ) {}

  @Get()
  async list(@Query() query: ListUsersAdminQueryDto) {
    const data = await this.listUsersAdmin.execute({
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 10,
      search: query.search,
      role: query.role,
      active: query.active,
    });
    return { data };
  }

  @Put(':id/role')
  async updateRole(
    @GetAuth() auth: AuthDto,
    @Param() { id }: BackOfficeUserIdParamDto,
    @Body() { role }: UpdateUserRoleDto,
  ) {
    await this.updateUserRole.execute(id, role, String(auth._id));
    return successResponse(this.i18n, 'message.updated');
  }

  @Put(':id/status')
  async updateStatus(
    @GetAuth() auth: AuthDto,
    @Param() { id }: BackOfficeUserIdParamDto,
    @Body() { active }: UpdateUserStatusDto,
  ) {
    await this.updateUserStatus.execute(id, active, String(auth._id));
    return successResponse(this.i18n, 'message.updated');
  }
}
