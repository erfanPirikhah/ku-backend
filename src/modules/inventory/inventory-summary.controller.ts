import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';

@ApiTags('inventory')
@Controller('inventory')
export class InventorySummaryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Overall inventory grouped by raw material (kg)' })
  getSummary() {
    return this.inventory.getSummary();
  }
}
