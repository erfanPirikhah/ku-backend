import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../common/swagger/api-response.dto';
import { CreateGradeDto, GradeQueryDto, UpdateGradeDto } from './dto/grade.dto';
import { GradeEnvelopeDto, GradeListEnvelopeDto } from './dto/grade-response.dto';
import { GradesService } from './grades.service';

@ApiTags('grades')
@Controller('grades')
export class GradesController {
  constructor(private readonly grades: GradesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a grade (identity only, no composition is assumed)' })
  @ApiCreatedResponse({
    type: GradeEnvelopeDto,
    description: 'Grade created. `data.compositionLimits` is empty: no limit is assumed.',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Validation failure (400 `BAD_REQUEST`)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description: 'Duplicate grade code (409 `GRADE_CODE_TAKEN`)',
  })
  create(@Body() dto: CreateGradeDto) {
    return this.grades.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List grades (composition limits are returned by the detail route)' })
  @ApiOkResponse({
    type: GradeListEnvelopeDto,
    description: 'Paginated grade summaries inside `{ success, data: { items, meta } }`',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid query parameters (400 `BAD_REQUEST`)',
  })
  findAll(@Query() query: GradeQueryDto) {
    return this.grades.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a grade with its configured composition limits' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: GradeEnvelopeDto,
    description: 'The grade with its configured composition limits (`compositionLimits`)',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown grade (404 `GRADE_NOT_FOUND`)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.grades.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update grade identity data' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: GradeEnvelopeDto,
    description: 'Updated grade with its configured composition limits',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid body or `null` for a non-nullable field (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown grade (404 `GRADE_NOT_FOUND`)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description: 'Duplicate grade code (409 `GRADE_CODE_TAKEN`)',
  })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateGradeDto) {
    return this.grades.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a grade (no hard delete)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: GradeEnvelopeDto,
    description: 'The deactivated grade (`isActive: false`)',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown grade (404 `GRADE_NOT_FOUND`)',
  })
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.grades.deactivate(id);
  }
}
