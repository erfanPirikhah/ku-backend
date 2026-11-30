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
import { BatchStatus } from '../../batches/enums/batch-status.enum';
import { MaterialBatch } from '../../batches/entities/material-batch.entity';
import { ChemicalAnalysisSource } from '../enums/analysis-source.enum';
import { AnalysisValidity } from '../enums/analysis-validity.enum';

/**
 * A measured element value for one batch. Records are append-only: corrections are
 * new records, so the full analysis history stays available for traceability.
 */
@Entity({ name: 'chemical_analyses' })
@Index('ix_chemical_analyses_batch_element', ['batchId', 'elementSymbol'])
@Index('ix_chemical_analyses_batch_date', ['batchId', 'analysisDate'])
export class ChemicalAnalysis {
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

  @ApiProperty({ description: 'Chemical element symbol as entered, normalised to upper case', example: 'Si' })
  @Column({ name: 'element_symbol', type: 'varchar', length: 8 })
  elementSymbol: string;

  @ApiProperty({ description: 'Measured percentage (%), 4 decimal places', example: 2.15 })
  @Column({
    type: 'numeric',
    precision: 8,
    scale: 4,
    transformer: decimalTransformer(4),
  })
  percentage: number;

  @ApiProperty({ description: 'Analysis date (YYYY-MM-DD)', example: '2026-11-29' })
  @Column({ name: 'analysis_date', type: 'date' })
  analysisDate: string;

  @ApiProperty({ enum: ChemicalAnalysisSource })
  @Column({ type: 'varchar', length: 32 })
  source: ChemicalAnalysisSource;

  @ApiProperty({ enum: AnalysisValidity, description: 'Explicit validity; never assumed' })
  @Column({ name: 'validity_status', type: 'varchar', length: 32 })
  validityStatus: AnalysisValidity;

  @ApiProperty({ required: false, nullable: true })
  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
