import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';

export class BackOfficeUserIdParamDto {
  @IsMongoId()
  id: string;
}

export class ListUsersAdminQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number = 10;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(UserRoleEnum)
  role?: UserRoleEnum;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  active?: boolean;
}

export class UpdateUserRoleDto {
  @IsEnum(UserRoleEnum)
  role: UserRoleEnum;
}

export class UpdateUserStatusDto {
  @IsBoolean()
  active: boolean;
}
