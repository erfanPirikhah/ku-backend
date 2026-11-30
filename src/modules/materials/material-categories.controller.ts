import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  CreateMaterialCategoryDto,
  MaterialCategoryQueryDto,
  UpdateMaterialCategoryDto,
} from './dto/material-category.dto';
import { MaterialCategoriesService } from './material-categories.service';

@ApiTags('material-categories')
@Controller('material-categories')
export class MaterialCategoriesController {
  constructor(private readonly categories: MaterialCategoriesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a material category' })
  create(@Body() dto: CreateMaterialCategoryDto) {
    return this.categories.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List material categories' })
  findAll(@Query() query: MaterialCategoryQueryDto) {
    return this.categories.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a material category' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a material category' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateMaterialCategoryDto) {
    return this.categories.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a material category (no hard delete)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.deactivate(id);
  }
}
