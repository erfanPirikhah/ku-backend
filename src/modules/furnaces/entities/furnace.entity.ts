import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../common/numeric.transformer';

/**
 * A melting furnace. Only identity and nominal capacity are stored: no technical
 * parameters are invented here, and furnaces are never hard-deleted so future
 * melting records can keep referencing them.
 */
@Entity({ name: 'furnaces' })
export class Furnace {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Induction furnace 1' })
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @ApiProperty({ example: 'FUR-01', maxLength: 40 })
  @Column({ type: 'varchar', length: 40, unique: true })
  code: string;

  @ApiProperty({ description: 'Nominal capacity in kg (greater than zero)', example: 500 })
  @Column({
    name: 'nominal_capacity_kg',
    type: 'numeric',
    precision: 14,
    scale: 3,
    transformer: decimalTransformer(3),
  })
  nominalCapacityKg: number;

  @ApiProperty({ required: false, nullable: true })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({ default: true })
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
