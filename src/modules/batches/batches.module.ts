import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InventoryTransaction } from '../inventory/entities/inventory-transaction.entity';
import { MaterialsModule } from '../materials/materials.module';
import { BatchesController } from './batches.controller';
import { BatchesService } from './batches.service';
import { MaterialBatch } from './entities/material-batch.entity';
import { MaterialBatchesController } from './material-batches.controller';

@Module({
  imports: [TypeOrmModule.forFeature([MaterialBatch, InventoryTransaction]), MaterialsModule],
  controllers: [MaterialBatchesController, BatchesController],
  providers: [BatchesService],
  exports: [BatchesService],
})
export class BatchesModule {}
