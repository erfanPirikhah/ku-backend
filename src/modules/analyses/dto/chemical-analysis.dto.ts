import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  Validate,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { IsDateOnlyConstraint } from '../../../common/validators/is-date-only.constraint';
import { ChemicalAnalysisSource } from '../enums/analysis-source.enum';
import { AnalysisValidity } from '../enums/analysis-validity.enum';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateChemicalAnalysisDto {
  @ApiProperty({
    description: 'Element symbol (not restricted to a fixed list)',
    example: 'Si',
    maxLength: 3,
  })
  @Transform(trimUpper)
  @IsString()
  @Matches(/^[A-Z]{1,3}$/, { message: 'elementSymbol must be 1-3 letters, e.g. C, Si, Mn' })
  elementSymbol: string;

  @ApiProperty({ description: 'Measured percentage, 0-100 with up to 4 decimals', example: 2.15 })
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  percentage: number;

  @ApiProperty({ example: '2026-11-29', description: 'Analysis date (YYYY-MM-DD)' })
  @Validate(IsDateOnlyConstraint)
  analysisDate: string;

  @ApiProperty({ enum: ChemicalAnalysisSource, example: ChemicalAnalysisSource.LABORATORY })
  @IsEnum(ChemicalAnalysisSource)
  source: ChemicalAnalysisSource;

  @ApiProperty({
    enum: AnalysisValidity,
    description: 'Required: a record is never assumed valid',
    example: AnalysisValidity.VALID,
  })
  @IsEnum(AnalysisValidity)
  validityStatus: AnalysisValidity;

  @ApiPropertyOptional({ maxLength: 2000 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class ChemicalAnalysisQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by element symbol', example: 'C' })
  @Transform(trimUpper)
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{1,3}$/)
  elementSymbol?: string;

  @ApiPropertyOptional({ enum: AnalysisValidity })
  @IsOptional()
  @IsEnum(AnalysisValidity)
  validityStatus?: AnalysisValidity;

  @ApiPropertyOptional({ enum: ChemicalAnalysisSource })
  @IsOptional()
  @IsEnum(ChemicalAnalysisSource)
  source?: ChemicalAnalysisSource;
}
