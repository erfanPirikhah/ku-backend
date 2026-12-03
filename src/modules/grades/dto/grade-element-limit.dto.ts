import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const nullableTrim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

export class CreateGradeElementLimitDto {
  @ApiProperty({ format: 'uuid', description: 'Existing chemical element' })
  @IsUUID()
  chemicalElementId: string;

  @ApiPropertyOptional({
    description: 'Minimum percentage; omit when no lower limit is configured',
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  minimumPercentage?: number | null;

  @ApiPropertyOptional({
    description: 'Maximum percentage; omit when no upper limit is configured',
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  maximumPercentage?: number | null;

  @ApiPropertyOptional({ description: 'Target percentage', minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  targetPercentage?: number | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @Transform(nullableTrim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

/**
 * The element cannot be changed on an existing configuration: delete the row and
 * create one for the correct element instead. A `null` percentage explicitly
 * clears that limit; an omitted one leaves it unchanged.
 */
export class UpdateGradeElementLimitDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 100, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  minimumPercentage?: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 100, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  maximumPercentage?: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 100, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  targetPercentage?: number | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @Transform(nullableTrim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
