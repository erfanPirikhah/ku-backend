import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response-side schemas for Swagger documentation only.
 *
 * These classes describe the payloads that the existing services already return;
 * they are never instantiated and do not change the actual API responses.
 */

export class PageMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 1 })
  total: number;

  @ApiProperty({ example: 1 })
  totalPages: number;
}

export class ApiErrorDetailDto {
  @ApiPropertyOptional({ example: 'code' })
  field?: string;

  @ApiProperty({ example: 'code must be a string' })
  message: string;
}

export class ApiErrorBodyDto {
  @ApiProperty({ example: 404 })
  statusCode: number;

  @ApiProperty({ example: 'GRADE_NOT_FOUND' })
  code: string;

  @ApiProperty({ example: "Grade '…' was not found" })
  message: string;

  @ApiPropertyOptional({
    type: () => ApiErrorDetailDto,
    isArray: true,
    description: 'Per-field validation details, present on request validation failures',
  })
  details?: ApiErrorDetailDto[];
}

export class ApiErrorResponseDto {
  @ApiProperty({ example: false })
  success: false;

  @ApiProperty({ type: () => ApiErrorBodyDto })
  error: ApiErrorBodyDto;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-03T10:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: '/api/grades/00000000-0000-4000-8000-000000000000' })
  path: string;
}

export class DeletedResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: true })
  deleted: true;
}
