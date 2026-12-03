import { ApiProperty } from '@nestjs/swagger';
import { PageMetaDto } from '../../../common/swagger/api-response.dto';

/**
 * Swagger response schemas for the furnaces module. They mirror the payload
 * built by `FurnacesService`; no response shape changes.
 */

export class FurnaceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Induction furnace 1' })
  name: string;

  @ApiProperty({ example: 'FUR-01' })
  code: string;

  @ApiProperty({ example: 500 })
  nominalCapacityKg: number;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class FurnaceListResponseDto {
  @ApiProperty({ type: () => FurnaceResponseDto, isArray: true })
  items: FurnaceResponseDto[];

  @ApiProperty({ type: () => PageMetaDto })
  meta: PageMetaDto;
}

export class FurnaceEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => FurnaceResponseDto })
  data: FurnaceResponseDto;
}

export class FurnaceListEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: () => FurnaceListResponseDto })
  data: FurnaceListResponseDto;
}
