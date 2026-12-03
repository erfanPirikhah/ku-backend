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
import { CreateFurnaceDto, FurnaceQueryDto, UpdateFurnaceDto } from './dto/furnace.dto';
import { FurnaceEnvelopeDto, FurnaceListEnvelopeDto } from './dto/furnace-response.dto';
import { FurnacesService } from './furnaces.service';

@ApiTags('furnaces')
@Controller('furnaces')
export class FurnacesController {
  constructor(private readonly furnaces: FurnacesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a furnace' })
  @ApiCreatedResponse({
    type: FurnaceEnvelopeDto,
    description: 'The created furnace',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Validation failure, e.g. non-positive capacity (400 `BAD_REQUEST`)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description: 'Duplicate furnace code (409 `FURNACE_CODE_TAKEN`)',
  })
  create(@Body() dto: CreateFurnaceDto) {
    return this.furnaces.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List furnaces' })
  @ApiOkResponse({
    type: FurnaceListEnvelopeDto,
    description: 'Paginated furnaces inside `{ success, data: { items, meta } }`',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid query parameters (400 `BAD_REQUEST`)',
  })
  findAll(@Query() query: FurnaceQueryDto) {
    return this.furnaces.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a furnace' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: FurnaceEnvelopeDto,
    description: 'The requested furnace',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown furnace (404 `FURNACE_NOT_FOUND`)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.furnaces.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a furnace' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: FurnaceEnvelopeDto,
    description: 'The updated furnace',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid body, including a non-positive capacity (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown furnace (404 `FURNACE_NOT_FOUND`)',
  })
  @ApiConflictResponse({
    type: ApiErrorResponseDto,
    description: 'Duplicate furnace code (409 `FURNACE_CODE_TAKEN`)',
  })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateFurnaceDto) {
    return this.furnaces.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a furnace (no hard delete)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: FurnaceEnvelopeDto,
    description: 'The deactivated furnace (`isActive: false`)',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid UUID (400 `BAD_REQUEST`)',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Unknown furnace (404 `FURNACE_NOT_FOUND`)',
  })
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.furnaces.deactivate(id);
  }
}
