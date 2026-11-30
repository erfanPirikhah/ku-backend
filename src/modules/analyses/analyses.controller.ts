import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { ChemicalAnalysesService } from './chemical-analyses.service';

@ApiTags('chemical-analyses')
@Controller('analyses')
export class AnalysesController {
  constructor(private readonly analyses: ChemicalAnalysesService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a chemical analysis record' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.analyses.findOne(id);
  }
}
