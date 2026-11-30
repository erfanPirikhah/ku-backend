import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  CreateInventoryTransactionDto,
  InventoryTransactionQueryDto,
} from './dto/inventory-transaction.dto';
import { InventoryService } from './inventory.service';

@ApiTags('inventory')
@Controller('batches/:batchId')
export class BatchInventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('inventory')
  @ApiOperation({ summary: 'Retrieve the current inventory and ledger consistency for a batch' })
  @ApiParam({ name: 'batchId', format: 'uuid' })
  getInventory(@Param('batchId', ParseUUIDPipe) batchId: string) {
    return this.inventory.getBalance(batchId);
  }

  @Get('inventory-transactions')
  @ApiOperation({ summary: 'Retrieve the inventory transaction history of a batch' })
  @ApiParam({ name: 'batchId', format: 'uuid' })
  getHistory(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Query() query: InventoryTransactionQueryDto,
  ) {
    return this.inventory.findHistory(batchId, query);
  }

  @Post('inventory-transactions')
  @ApiOperation({
    summary: 'Register an IN, OUT or ADJUSTMENT movement (append-only ledger)',
  })
  @ApiParam({ name: 'batchId', format: 'uuid' })
  record(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Body() dto: CreateInventoryTransactionDto,
  ) {
    return this.inventory.record(batchId, dto);
  }
}
