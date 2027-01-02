import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import { SavedRouteKind } from '@/modules/users/domain/entities/savedRoute.types';

export class SavedRouteItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  id: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  slug: string;

  @IsIn(['destination', 'gastronomy'])
  kind: SavedRouteKind;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @IsString()
  @MaxLength(240)
  subtitle: string;

  @IsString()
  @MaxLength(100)
  meta: string;

  @IsString()
  @MaxLength(300)
  image: string;

  @IsString()
  @MaxLength(500)
  prompt: string;

  @IsOptional()
  @IsNumber()
  addedAt?: number;
}

export class SaveMyRouteDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SavedRouteItemDto)
  items: SavedRouteItemDto[];
}
