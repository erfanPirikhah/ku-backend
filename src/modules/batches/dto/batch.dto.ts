import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  Validate,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { IsDateOnlyConstraint } from '../../../common/validators/is-date-only.constraint';
import { BatchStatus } from '../enums/batch-status.enum';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateBatchDto {
  @ApiProperty({ example: 'B-2026-001', maxLength: 80, description: 'Unique per raw material' })
  @Transform(trim)
  @IsString()
  @Length(1, 80)
  batchNumber: string;

  @ApiPropertyOptional({ example: 'Supplier A', maxLength: 160 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  supplierName?: string;

  @ApiProperty({
    description: 'Initial quantity in kg; recorded as an opening IN transaction',
    example: 1000,
    minimum: 0,
    maximum: 1000000000,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(1000000000)
  initialQuantityKg: number;

  @ApiProperty({ example: '2026-11-30', description: 'Receipt date (YYYY-MM-DD)' })
  @Validate(IsDateOnlyConstraint)
  receivedAt: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    enum: BatchStatus,
    default: BatchStatus.NO_VALID_INFORMATION,
    description: 'Defaults to NO_VALID_INFORMATION: approval is never assumed',
  })
  @IsOptional()
  @IsEnum(BatchStatus)
  status?: BatchStatus;
}

/**
 * initialQuantityKg is intentionally not applied: quantities only change through the
 * inventory ledger. Status and descriptive metadata can be corrected here.
 */
export class UpdateBatchDto extends PartialType(CreateBatchDto) {}

export class BatchQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: BatchStatus })
  @IsOptional()
  @IsEnum(BatchStatus)
  status?: BatchStatus;

  @ApiPropertyOptional({ description: 'Search in batch number or supplier name' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;
}
