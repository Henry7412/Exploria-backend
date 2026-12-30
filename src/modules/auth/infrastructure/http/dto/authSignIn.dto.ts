import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

const normalizeLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class AuthSignInDto {
  @IsOptional()
  @IsString()
  @Transform(normalizeLower)
  identifier?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeLower)
  username?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeLower)
  emailOrPhone?: string;

  @IsNotEmpty({ message: 'Ingresa tu contraseña.' })
  @IsString()
  password: string;
}
