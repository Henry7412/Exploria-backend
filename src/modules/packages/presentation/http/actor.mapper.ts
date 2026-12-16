import { Actor } from '@/modules/packages/domain/entities/package.entity';
import { AuthDto } from '@/Shared/Infrastructure/Common/Dto/Auth.dto';

/** Convierte el usuario autenticado (JWT) en el actor de auditoría. */
export const toActor = (auth: AuthDto): Actor => ({
  names: auth.names,
  lastNames: auth.lastNames,
  picture: auth.picturePath || '',
});
