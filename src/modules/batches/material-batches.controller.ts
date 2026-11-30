import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { BatchesService } from './batches.service';
import { BatchQueryDto, CreateBatchDto } from './dto/batch.dto';

@ApiTags('material-batches')
@Controller('materials/:materialId/batches')
export class MaterialBatchesController {
  constructor(private readonly batches: BatchesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a batch and its opening inventory transaction' })
  @ApiParam({ name: 'materialId', format: 'uuid' })
  create(@Param('materialId', ParseUUIDPipe) materialId: string, @Body() dto: CreateBatchDto) {
    return this.batches.create(materialId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List batches of a raw material' })
  @ApiParam({ name: 'materialId', format: 'uuid' })
  findAll(@Param('materialId', ParseUUIDPipe) materialId: string, @Query() query: BatchQueryDto) {
    return this.batches.findAll(materialId, query);
  }
}
