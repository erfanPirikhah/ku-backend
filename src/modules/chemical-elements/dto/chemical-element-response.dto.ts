import { ApiProperty } from '@nestjs/swagger';
import { PageMetaDto } from '../../../common/swagger/api-response.dto';

/**
 * Swagger response schemas for the chemical-elements module. They mirror the
 * payload built by `ChemicalElementsService`; no response shape changes.
 */

export class ChemicalElementResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Carbon' })
  name: string;

  @ApiProperty({ example: 'C' })
  symbol: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class ChemicalElementListResponseDto {
  @ApiProperty({ type: () => ChemicalElementResponseDto, isArray: true })
  items: ChemicalElementResponseDto[];

  @ApiProperty({ type: () => PageMetaDto })
  meta: PageMetaDto;
}

export class ChemicalElementEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => ChemicalElementResponseDto })
  data: ChemicalElementResponseDto;
}

export class ChemicalElementListEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => ChemicalElementListResponseDto })
  data: ChemicalElementListResponseDto;
}
