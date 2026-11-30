import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MaterialBatch } from '../batches/entities/material-batch.entity';
import { RawMaterial } from '../materials/entities/raw-material.entity';
import { BatchInventoryController } from './batch-inventory.controller';
import { InventoryTransaction } from './entities/inventory-transaction.entity';
import { InventoryService } from './inventory.service';
import { InventorySummaryController } from './inventory-summary.controller';

@Module({
  imports: [TypeOrmModule.forFeature([InventoryTransaction, MaterialBatch, RawMaterial])],
  controllers: [BatchInventoryController, InventorySummaryController],
  providers: [InventoryService],
})
export class InventoryModule {}
