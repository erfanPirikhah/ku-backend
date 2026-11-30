import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { ChemicalAnalysesService } from './chemical-analyses.service';
import {
  ChemicalAnalysisQueryDto,
  CreateChemicalAnalysisDto,
} from './dto/chemical-analysis.dto';

@ApiTags('chemical-analyses')
@Controller('batches/:batchId/analyses')
export class BatchAnalysesController {
  constructor(private readonly analyses: ChemicalAnalysesService) {}

  @Post()
  @ApiOperation({ summary: 'Register a chemical analysis record for a batch' })
  @ApiParam({ name: 'batchId', format: 'uuid' })
  create(@Param('batchId', ParseUUIDPipe) batchId: string, @Body() dto: CreateChemicalAnalysisDto) {
    return this.analyses.create(batchId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List chemical analysis records of a batch (history is kept)' })
  @ApiParam({ name: 'batchId', format: 'uuid' })
  findAll(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Query() query: ChemicalAnalysisQueryDto,
  ) {
    return this.analyses.findAllForBatch(batchId, query);
  }
}
