import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateChemicalElementDto {
  @ApiProperty({ example: 'Carbon', maxLength: 120 })
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  name: string;

  @ApiProperty({
    example: 'C',
    maxLength: 3,
    description: 'Unique, upper case, 1-3 letters. The allowed set is not fixed.',
  })
  @Transform(trimUpper)
  @IsString()
  @Length(1, 3)
  @Matches(/^[A-Z]{1,3}$/, { message: 'symbol must be 1-3 letters' })
  symbol: string;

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

export class UpdateChemicalElementDto extends PartialType(CreateChemicalElementDto) {}

export class ChemicalElementQueryDto extends PaginationQueryDto {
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

  @ApiPropertyOptional({ description: 'Search in name or symbol' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}
