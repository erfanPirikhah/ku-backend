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
  ChemicalElementQueryDto,
  CreateChemicalElementDto,
  UpdateChemicalElementDto,
} from './dto/chemical-element.dto';
import {
  ChemicalElementEnvelopeDto,
  ChemicalElementListEnvelopeDto,
} from './dto/chemical-element-response.dto';
import { ChemicalElementsService } from './chemical-elements.service';

@ApiTags('chemical-elements')
@Controller('chemical-elements')
export class ChemicalElementsController {
  constructor(private readonly elements: ChemicalElementsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a chemical element definition' })
  @ApiCreatedResponse({
    type: ChemicalElementEnvelopeDto,
    description: 'The created element with its normalised upper-case symbol',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Validation failure (400 `BAD_REQUEST`)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description: 'Duplicate element symbol (409 `CHEMICAL_ELEMENT_SYMBOL_TAKEN`)',
  })
  create(@Body() dto: CreateChemicalElementDto) {
    return this.elements.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List chemical elements' })
  @ApiOkResponse({
    type: ChemicalElementListEnvelopeDto,
    description: 'Paginated elements inside `{ success, data: { items, meta } }`',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid query parameters (400 `BAD_REQUEST`)',
  })
  findAll(@Query() query: ChemicalElementQueryDto) {
    return this.elements.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a chemical element' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: ChemicalElementEnvelopeDto,
    description: 'The requested element',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown element (404 `CHEMICAL_ELEMENT_NOT_FOUND`)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.elements.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a chemical element' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: ChemicalElementEnvelopeDto,
    description: 'The updated element',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid body or `null` for a non-nullable field (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown element (404 `CHEMICAL_ELEMENT_NOT_FOUND`)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description: 'Duplicate element symbol (409 `CHEMICAL_ELEMENT_SYMBOL_TAKEN`)',
  })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateChemicalElementDto) {
    return this.elements.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a chemical element (no hard delete)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: ChemicalElementEnvelopeDto,
    description: 'The deactivated element (`isActive: false`)',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown element (404 `CHEMICAL_ELEMENT_NOT_FOUND`)',
  })
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.elements.deactivate(id);
  }
}
