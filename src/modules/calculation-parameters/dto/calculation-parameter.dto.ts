import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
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

export class CreateCalculationParameterDto {
  @ApiProperty({
    example: 'MELT_LOSS_FACTOR',
    maxLength: 80,
    description: 'Unique within its (grade, furnace) scope; normalised to upper case',
  })
  @Transform(trimUpper)
  @IsString()
  @Length(1, 80)
  @Matches(/^[A-Z0-9][A-Z0-9_.-]*$/, {
    message: 'code may contain upper-case letters, digits, dot, hyphen and underscore only',
  })
  code: string;

  @ApiProperty({ example: 'Melt loss factor', maxLength: 160 })
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  name: string;

  @ApiProperty({
    description: 'Configured value; required and never defaulted',
    example: 2.5,
    minimum: -1000000000,
    maximum: 1000000000,
  })
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-1000000000)
  @Max(1000000000)
  numericValue: number;

  @ApiPropertyOptional({ example: '%', maxLength: 32 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(32)
  unit?: string;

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

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Optional grade scope; omit or null for a grade-independent parameter',
  })
  @IsOptional()
  @IsUUID()
  gradeId?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Optional furnace scope; omit or null for a furnace-independent parameter',
  })
  @IsOptional()
  @IsUUID()
  furnaceId?: string | null;
}

export class UpdateCalculationParameterDto extends PartialType(CreateCalculationParameterDto) {}

export class CalculationParameterQueryDto extends PaginationQueryDto {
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

  @ApiPropertyOptional({ description: 'Filter by exact parameter code (case-insensitive)' })
  @Transform(trimUpper)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  code?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by grade scope' })
  @IsOptional()
  @IsUUID()
  gradeId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by furnace scope' })
  @IsOptional()
  @IsUUID()
  furnaceId?: string;

  @ApiPropertyOptional({ description: 'Search in code or name' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;
}
