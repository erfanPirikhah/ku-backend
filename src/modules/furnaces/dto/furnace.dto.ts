import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateFurnaceDto {
  @ApiProperty({ example: 'Induction furnace 1', maxLength: 160 })
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  name: string;

  @ApiProperty({ example: 'FUR-01', maxLength: 40, description: 'Unique, upper case' })
  @Transform(trimUpper)
  @IsString()
  @Length(1, 40)
  @Matches(/^[A-Z0-9][A-Z0-9_-]*$/, {
    message: 'code may contain upper-case letters, digits, hyphen and underscore only',
  })
  code: string;

  @ApiProperty({
    description: 'Nominal capacity in kg, greater than zero',
    example: 500,
    minimum: 0.001,
    maximum: 1000000000,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(1000000000)
  nominalCapacityKg: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateFurnaceDto extends PartialType(CreateFurnaceDto) {}

export class FurnaceQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by active flag' })
  @Transform(({ value }) =>
    value === undefined || value === ''
      ? undefined
      : value === 'true'
        ? true
        : value === 'false'
          ? false
          : value,
  )
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Search in name or code' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;
}
