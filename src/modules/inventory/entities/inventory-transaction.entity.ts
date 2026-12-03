import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../common/numeric.transformer';
import { MaterialBatch } from '../../batches/entities/material-batch.entity';
import { InventoryTransactionType } from '../enums/inventory-transaction-type.enum';

/**
 * Append-only inventory ledger. IN and OUT store a positive quantity; ADJUSTMENT
 * stores a signed quantity. There is deliberately no update or delete API.
 */
@Entity({ name: 'inventory_transactions' })
@Index('ix_inventory_transactions_batch_occurred', ['batchId', 'occurredAt'])
export class InventoryTransaction {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ name: 'batch_id', type: 'uuid' })
  batchId: string;

  @ApiProperty({ type: () => MaterialBatch })
  @ManyToOne(() => MaterialBatch, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'batch_id' })
  batch: MaterialBatch;

  @ApiProperty({ enum: InventoryTransactionType })
  @Column({ type: 'varchar', length: 16 })
  type: InventoryTransactionType;

  @ApiProperty({
    description: 'IN/OUT: positive quantity (kg). ADJUSTMENT: signed correction (kg).',
    example: 250,
  })
  @Column({
    name: 'quantity_kg',
    type: 'numeric',
    precision: 14,
    scale: 3,
    transformer: decimalTransformer(3),
  })
  quantityKg: number;

  @ApiProperty({ description: 'Transaction date and time (ISO 8601)' })
  @Column({ name: 'occurred_at', type: 'timestamptz' })
  occurredAt: Date;

  @ApiProperty({ description: 'Why the movement happened', example: 'Opening inventory for batch B-2026-001' })
  @Column({ type: 'varchar', length: 500 })
  reason: string;

  @ApiProperty({ required: false, nullable: true, example: 'GRN-1042' })
  @Column({ name: 'reference_code', type: 'varchar', length: 80, nullable: true })
  referenceCode: string | null;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
