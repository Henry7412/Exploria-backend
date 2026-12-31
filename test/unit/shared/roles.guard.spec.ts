import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { RolesGuard } from '@/Shared/Infrastructure/Jwt/Guards/Roles.guard';

describe('RolesGuard', () => {
  const makeContext = (role?: UserRoleEnum) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: role ? { role } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  it('permite acceso si la ruta no exige roles', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;

    expect(new RolesGuard(reflector).canActivate(makeContext())).toBe(true);
  });

  it('permite ADMIN y rechaza USER con ForbiddenException', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRoleEnum.ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(makeContext(UserRoleEnum.ADMIN))).toBe(true);
    expect(() => guard.canActivate(makeContext(UserRoleEnum.USER))).toThrow(
      ForbiddenException,
    );
    expect(() => guard.canActivate(makeContext())).toThrow(ForbiddenException);
  });
});
