import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class ChatPaginationQueryDto {
  @IsNotEmpty()
  @IsNumber()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => Number(value))
  page: number = 1;

  @IsNotEmpty()
  @IsNumber()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => Number(value))
  pageSize: number = 10;

  @IsOptional()
  @IsString()
  deviceId?: string;
}
