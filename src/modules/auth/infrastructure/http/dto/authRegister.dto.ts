import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class AuthRegisterDto {
  @IsNotEmpty({ message: 'Ingresa tus nombres.' })
  @IsString()
  @MinLength(3, { message: 'Nombres: mínimo 3 caracteres.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  names: string;

  @IsNotEmpty({ message: 'Ingresa tus apellidos.' })
  @IsString()
  @MinLength(3, { message: 'Apellidos: mínimo 3 caracteres.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  lastNames: string;

  @IsNotEmpty({ message: 'Ingresa un nombre de usuario.' })
  @IsString()
  @Matches(/^[a-z0-9._-]{3,30}$/, {
    message:
      'Usuario inválido: usa de 3 a 30 caracteres (letras, números, ".", "_" o "-").',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  username: string;

  @IsNotEmpty({ message: 'Ingresa tu correo electrónico.' })
  @IsEmail({}, { message: 'Ingresa un correo electrónico válido.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  phoneNumber?: string;

  @IsNotEmpty({ message: 'Ingresa una contraseña.' })
  @IsString()
  @MinLength(6, { message: 'Contraseña: mínimo 6 caracteres.' })
  password: string;
}
