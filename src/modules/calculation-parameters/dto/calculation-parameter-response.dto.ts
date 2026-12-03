import { ApiProperty } from '@nestjs/swagger';
import { PageMetaDto } from '../../../common/swagger/api-response.dto';

/**
 * Swagger response schemas for the calculation-parameters module. They mirror
 * the payload built by `CalculationParametersService`; no response shape changes.
 */

export class CalculationParameterRefDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Grey cast iron GG25' })
  name: string;

  @ApiProperty({ example: 'GG25' })
  code: string;
}

export class CalculationParameterResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'MELT_LOSS_FACTOR' })
  code: string;

  @ApiProperty({ example: 'Melt loss factor' })
  name: string;

  @ApiProperty({ example: 2.5, description: 'Configured value; never defaulted' })
  numericValue: number;

  @ApiProperty({ type: String, nullable: true, example: '%' })
  unit: string | null;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  gradeId: string | null;

  @ApiProperty({ type: () => CalculationParameterRefDto, nullable: true })
  grade: CalculationParameterRefDto | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  furnaceId: string | null;

  @ApiProperty({ type: () => CalculationParameterRefDto, nullable: true })
  furnace: CalculationParameterRefDto | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class CalculationParameterListResponseDto {
  @ApiProperty({ type: () => CalculationParameterResponseDto, isArray: true })
  items: CalculationParameterResponseDto[];

  @ApiProperty({ type: () => PageMetaDto })
  meta: PageMetaDto;
}

export class CalculationParameterEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => CalculationParameterResponseDto })
  data: CalculationParameterResponseDto;
}

export class CalculationParameterListEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => CalculationParameterListResponseDto })
  data: CalculationParameterListResponseDto;
}
