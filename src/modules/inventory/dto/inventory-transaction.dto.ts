import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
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
import { IsNotFutureDateConstraint } from '../../../common/validators/is-not-future-date.constraint';
import { InventoryTransactionType } from '../enums/inventory-transaction-type.enum';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateInventoryTransactionDto {
  @ApiProperty({ enum: InventoryTransactionType, example: InventoryTransactionType.IN })
  @IsEnum(InventoryTransactionType)
  type: InventoryTransactionType;

  @ApiProperty({
    description:
      'Kilograms. IN/OUT must be positive (direction comes from type); ADJUSTMENT must be signed and non-zero.',
    example: 250,
    minimum: -1000000000,
    maximum: 1000000000,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(-1000000000)
  @Max(1000000000)
  quantityKg: number;

  @ApiPropertyOptional({
    description: 'ISO 8601 date/time, defaults to now; may be backdated but not future-dated',
  })
  @IsOptional()
  @IsDateString()
  @Validate(IsNotFutureDateConstraint)
  occurredAt?: string;

  @ApiProperty({ description: 'Reason or description of the movement', maxLength: 500 })
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason: string;

  @ApiPropertyOptional({ maxLength: 64, example: 'GRN-1042' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(64)
  referenceCode?: string;
}

export class InventoryTransactionQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: InventoryTransactionType })
  @IsOptional()
  @IsEnum(InventoryTransactionType)
  type?: InventoryTransactionType;

  @ApiPropertyOptional({ description: 'Only transactions at or after this ISO date/time' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'Only transactions at or before this ISO date/time' })
  @IsOptional()
  @IsDateString()
  to?: string;
}
