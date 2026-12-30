import { IsEnum, IsNotEmpty, IsNumber, IsString } from 'class-validator';

import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';

export class PackageBodyDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsNumber()
  @IsNotEmpty()
  credits: number;

  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @IsString()
  @IsNotEmpty()
  @IsEnum(CoinTypesEnum)
  coin: CoinTypesEnum;
}
