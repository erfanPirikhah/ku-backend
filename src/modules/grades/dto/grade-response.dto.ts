import { ApiProperty } from '@nestjs/swagger';
import {
  DeletedResponseDto,
  PageMetaDto,
} from '../../../common/swagger/api-response.dto';

/**
 * Swagger response schemas for the grades module. They mirror the payloads built
 * by `GradesService` and `GradeElementLimitsService`; no response shape changes.
 */

export class GradeElementRefDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Carbon' })
  name: string;

  @ApiProperty({ example: 'C' })
  symbol: string;

  @ApiProperty({ example: true })
  isActive: boolean;
}

export class GradeElementLimitResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  gradeId: string;

  @ApiProperty({ type: () => GradeElementRefDto })
  element: GradeElementRefDto;

  @ApiProperty({ type: Number, nullable: true, example: 3.1 })
  minimumPercentage: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 3.5 })
  maximumPercentage: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 3.3 })
  targetPercentage: number | null;

  @ApiProperty({ type: String, nullable: true, example: 'Foundry-approved range' })
  notes: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class GradeSummaryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Grey cast iron GG25' })
  name: string;

  @ApiProperty({ example: 'GG25' })
  code: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class GradeResponseDto extends GradeSummaryResponseDto {
  @ApiProperty({
    type: () => GradeElementLimitResponseDto,
    isArray: true,
    description: 'Configured limits only; an element without an entry is unconfigured',
  })
  compositionLimits: GradeElementLimitResponseDto[];
}

export class GradeListResponseDto {
  @ApiProperty({ type: () => GradeSummaryResponseDto, isArray: true })
  items: GradeSummaryResponseDto[];

  @ApiProperty({ type: () => PageMetaDto })
  meta: PageMetaDto;
}

export class GradeElementLimitListResponseDto {
  @ApiProperty({ type: () => GradeElementLimitResponseDto, isArray: true })
  items: GradeElementLimitResponseDto[];
}

export class GradeEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => GradeResponseDto })
  data: GradeResponseDto;
}

export class GradeListEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => GradeListResponseDto })
  data: GradeListResponseDto;
}

export class GradeElementLimitEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => GradeElementLimitResponseDto })
  data: GradeElementLimitResponseDto;
}

export class GradeElementLimitListEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => GradeElementLimitListResponseDto })
  data: GradeElementLimitListResponseDto;
}

export class GradeElementLimitDeletedEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => DeletedResponseDto })
  data: DeletedResponseDto;
}
