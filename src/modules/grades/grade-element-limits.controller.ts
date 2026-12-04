import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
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
import {
  CreateGradeElementLimitDto,
  UpdateGradeElementLimitDto,
} from './dto/grade-element-limit.dto';
import {
  GradeElementLimitDeletedEnvelopeDto,
  GradeElementLimitEnvelopeDto,
  GradeElementLimitListEnvelopeDto,
} from './dto/grade-response.dto';
import { GradeElementLimitsService } from './grade-element-limits.service';

@ApiTags('grades')
@Controller('grades/:gradeId/element-limits')
export class GradeElementLimitsController {
  constructor(private readonly limits: GradeElementLimitsService) {}

  @Post()
  @ApiOperation({ summary: 'Configure a chemical composition limit for a grade and element' })
  @ApiParam({ name: 'gradeId', format: 'uuid' })
  @ApiCreatedResponse({
    type: GradeElementLimitEnvelopeDto,
    description: 'The configured limit; a bound that was not supplied is `null`',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description:
      'Invalid body, no configured bound, or inconsistent bounds (400 `INVALID_COMPOSITION_LIMIT` / `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown grade (404 `GRADE_NOT_FOUND`) or element (404 `CHEMICAL_ELEMENT_NOT_FOUND`)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description: 'The grade already has a limit for that element (409 `GRADE_ELEMENT_LIMIT_EXISTS`)',
  })
  create(@Param('gradeId', ParseUUIDPipe) gradeId: string, @Body() dto: CreateGradeElementLimitDto) {
    return this.limits.create(gradeId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List configured composition limits of a grade' })
  @ApiParam({ name: 'gradeId', format: 'uuid' })
  @ApiOkResponse({
    type: GradeElementLimitListEnvelopeDto,
    description:
      'Configured limits ordered by element symbol, as an array inside `{ success, data: [...] }`',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown grade (404 `GRADE_NOT_FOUND`)',
  })
  findAll(@Param('gradeId', ParseUUIDPipe) gradeId: string) {
    return this.limits.findAll(gradeId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve one composition limit of a grade' })
  @ApiParam({ name: 'gradeId', format: 'uuid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: GradeElementLimitEnvelopeDto,
    description: 'The configured limit of that grade',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description:
      'Unknown grade (404 `GRADE_NOT_FOUND`) or limit (404 `GRADE_ELEMENT_LIMIT_NOT_FOUND`)',
  })
  findOne(@Param('gradeId', ParseUUIDPipe) gradeId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.limits.findOne(gradeId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a composition limit (null clears a limit)' })
  @ApiParam({ name: 'gradeId', format: 'uuid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: GradeElementLimitEnvelopeDto,
    description: 'The updated limit; `null` cleared the supplied bound',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description:
      'Invalid body or an inconsistent merged configuration (400 `INVALID_COMPOSITION_LIMIT` / `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description:
      'Unknown grade (404 `GRADE_NOT_FOUND`) or limit for that grade (404 `GRADE_ELEMENT_LIMIT_NOT_FOUND`)',
  })
  update(
    @Param('gradeId', ParseUUIDPipe) gradeId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateGradeElementLimitDto,
  ) {
    return this.limits.update(gradeId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove a composition limit (the element becomes unconfigured)' })
  @ApiParam({ name: 'gradeId', format: 'uuid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: GradeElementLimitDeletedEnvelopeDto,
    description: 'The limit was removed: `{ id, deleted: true }`',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description:
      'Unknown grade (404 `GRADE_NOT_FOUND`) or limit for that grade (404 `GRADE_ELEMENT_LIMIT_NOT_FOUND`)',
  })
  remove(@Param('gradeId', ParseUUIDPipe) gradeId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.limits.remove(gradeId, id);
  }
}
