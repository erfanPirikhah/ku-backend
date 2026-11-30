import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../common/numeric.transformer';
import { RawMaterial } from '../../materials/entities/raw-material.entity';
import { BatchStatus } from '../enums/batch-status.enum';

/**
 * A received lot of a raw material. `initialQuantityKg` and `currentQuantityKg`
 * are immutable through the API: quantities only move through the inventory ledger.
 */
@Entity({ name: 'material_batches' })
@Unique('uq_material_batches_material_number', ['materialId', 'batchNumber'])
export class MaterialBatch {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Index('ix_material_batches_material_id')
  @Column({ name: 'material_id', type: 'uuid' })
  materialId: string;

  @ApiProperty({ type: () => RawMaterial })
  @ManyToOne(() => RawMaterial, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'material_id' })
  material: RawMaterial;

  @ApiProperty({ example: 'B-2026-001' })
  @Column({ name: 'batch_number', type: 'varchar', length: 80 })
  batchNumber: string;

  @ApiProperty({ required: false, nullable: true, example: 'Supplier A' })
  @Column({ name: 'supplier_name', type: 'varchar', length: 160, nullable: true })
  supplierName: string | null;

  @ApiProperty({ description: 'Quantity received when the batch was created (kg)', example: 1000 })
  @Column({
    name: 'initial_quantity_kg',
    type: 'numeric',
    precision: 14,
    scale: 3,
    transformer: decimalTransformer(3),
  })
  initialQuantityKg: number;

  @ApiProperty({ description: 'Current quantity derived from the inventory ledger (kg)', example: 750 })
  @Column({
    name: 'current_quantity_kg',
    type: 'numeric',
    precision: 14,
    scale: 3,
    transformer: decimalTransformer(3),
  })
  currentQuantityKg: number;

  @ApiProperty({ description: 'Purchase or receipt date (YYYY-MM-DD)', example: '2026-11-30' })
  @Column({ name: 'received_at', type: 'date' })
  receivedAt: string;

  @ApiProperty({ required: false, nullable: true })
  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @ApiProperty({ enum: BatchStatus, example: BatchStatus.NO_VALID_INFORMATION })
  @Index('ix_material_batches_status')
  @Column({ type: 'varchar', length: 32, default: BatchStatus.NO_VALID_INFORMATION })
  status: BatchStatus;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
