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
import {
  CalculationParameterEnvelopeDto,
  CalculationParameterListEnvelopeDto,
} from './dto/calculation-parameter-response.dto';
import {
  CalculationParameterQueryDto,
  CreateCalculationParameterDto,
  UpdateCalculationParameterDto,
} from './dto/calculation-parameter.dto';
import { CalculationParametersService } from './calculation-parameters.service';

@ApiTags('calculation-parameters')
@Controller('calculation-parameters')
export class CalculationParametersController {
  constructor(private readonly parameters: CalculationParametersService) {}

  @Post()
  @ApiOperation({ summary: 'Store a calculation parameter (configuration only, no formula)' })
  @ApiCreatedResponse({
    type: CalculationParameterEnvelopeDto,
    description: 'The stored parameter with its optional grade/furnace scope',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Validation failure, including a missing `numericValue` (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description:
      'Unknown grade or furnace scope (404 `GRADE_NOT_FOUND` / `FURNACE_NOT_FOUND`)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description:
      'Duplicate code within the same scope (409 `CALCULATION_PARAMETER_CODE_TAKEN`)',
  })
  create(@Body() dto: CreateCalculationParameterDto) {
    return this.parameters.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List calculation parameters (filters: code, isActive, gradeId, furnaceId, search)',
  })
  @ApiOkResponse({
    type: CalculationParameterListEnvelopeDto,
    description: 'Paginated parameters inside `{ success, data: { items, meta } }`',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid query parameters (400 `BAD_REQUEST`)',
  })
  findAll(@Query() query: CalculationParameterQueryDto) {
    return this.parameters.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a calculation parameter' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: CalculationParameterEnvelopeDto,
    description: 'The requested parameter',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown parameter (404 `CALCULATION_PARAMETER_NOT_FOUND`)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.parameters.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a calculation parameter' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: CalculationParameterEnvelopeDto,
    description: 'The updated parameter; `null` clears a nullable field/scope',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid body or `null` for a non-nullable field (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown parameter, grade or furnace (404)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description:
      'Changing the scope collides with an existing code (409 `CALCULATION_PARAMETER_CODE_TAKEN`)',
  })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCalculationParameterDto) {
    return this.parameters.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a calculation parameter (no hard delete)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: CalculationParameterEnvelopeDto,
    description: 'The deactivated parameter (`isActive: false`)',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown parameter (404 `CALCULATION_PARAMETER_NOT_FOUND`)',
  })
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.parameters.deactivate(id);
  }
}
