import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateRawMaterialDto {
  @ApiProperty({ example: 'Steel scrap', maxLength: 160 })
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  name: string;

  @ApiProperty({ example: 'RM-SCRAP-01', maxLength: 40, description: 'Unique, upper case' })
  @Transform(trimUpper)
  @IsString()
  @Length(1, 40)
  @Matches(/^[A-Z0-9][A-Z0-9_-]*$/, {
    message: 'code may contain upper-case letters, digits, hyphen and underscore only',
  })
  code: string;

  @ApiProperty({ format: 'uuid', description: 'Existing material category' })
  @IsUUID()
  categoryId: string;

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

export class UpdateRawMaterialDto extends PartialType(CreateRawMaterialDto) {}

export class RawMaterialQueryDto extends PaginationQueryDto {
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

  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by category' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ description: 'Search in name or code' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;
}
