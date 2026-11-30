import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  CreateRawMaterialDto,
  RawMaterialQueryDto,
  UpdateRawMaterialDto,
} from './dto/raw-material.dto';
import { MaterialsService } from './materials.service';

@ApiTags('materials')
@Controller('materials')
export class MaterialsController {
  constructor(private readonly materials: MaterialsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a raw material definition' })
  create(@Body() dto: CreateRawMaterialDto) {
    return this.materials.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List raw materials' })
  findAll(@Query() query: RawMaterialQueryDto) {
    return this.materials.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a raw material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.materials.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a raw material definition' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRawMaterialDto) {
    return this.materials.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a raw material (no hard delete)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.materials.deactivate(id);
  }
}
