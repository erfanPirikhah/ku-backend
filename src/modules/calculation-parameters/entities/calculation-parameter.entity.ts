import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../common/numeric.transformer';
import { Furnace } from '../../furnaces/entities/furnace.entity';
import { Grade } from '../../grades/entities/grade.entity';

/**
 * Named configuration value for future calculation services. This entity stores
 * configuration only; no formula, coefficient or default value is defined in code.
 *
 * `numericValue` is NOT NULL: a parameter without a value is simply not created,
 * so a missing configuration can never be mistaken for a stored zero.
 *
 * Scope: `gradeId` and `furnaceId` are both optional. Uniqueness of `code` is per
 * scope — enforced by a unique expression index in the migration that treats NULL
 * as its own scope value, for example (`code`, grade, furnace).
 */
@Entity({ name: 'calculation_parameters' })
export class CalculationParameter {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'MELT_LOSS_FACTOR', maxLength: 80 })
  @Column({ type: 'varchar', length: 80 })
  code: string;

  @ApiProperty({ example: 'Melt loss factor' })
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @ApiProperty({ description: 'Configured numeric value (no default, never assumed)', example: 2.5 })
  @Column({
    name: 'numeric_value',
    type: 'numeric',
    precision: 18,
    scale: 6,
    transformer: decimalTransformer(6),
  })
  numericValue: number;

  @ApiProperty({ required: false, nullable: true, example: '%' })
  @Column({ type: 'varchar', length: 32, nullable: true })
  unit: string | null;

  @ApiProperty({ required: false, nullable: true })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({ default: true })
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @ApiProperty({ format: 'uuid', required: false, nullable: true })
  @Index('ix_calculation_parameters_grade_id')
  @Column({ name: 'grade_id', type: 'uuid', nullable: true })
  gradeId: string | null;

  @ApiProperty({ type: () => Grade, required: false, nullable: true })
  @ManyToOne(() => Grade, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'grade_id' })
  grade: Grade | null;

  @ApiProperty({ format: 'uuid', required: false, nullable: true })
  @Index('ix_calculation_parameters_furnace_id')
  @Column({ name: 'furnace_id', type: 'uuid', nullable: true })
  furnaceId: string | null;

  @ApiProperty({ type: () => Furnace, required: false, nullable: true })
  @ManyToOne(() => Furnace, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'furnace_id' })
  furnace: Furnace | null;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
