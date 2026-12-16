import { SetMetadata } from '@nestjs/common';

import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';

export const ROLES_KEY = 'roles';

export const Roles = (...roles: UserRoleEnum[]) =>
  SetMetadata(ROLES_KEY, roles);
