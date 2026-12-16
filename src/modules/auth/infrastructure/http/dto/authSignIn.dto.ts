import { Transform } from 'class-transformer';
import { IsOptional } from 'class-validator';

export class AuthSignInDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  emailOrPhone?: string;

  @IsOptional()
  password?: string;
}
