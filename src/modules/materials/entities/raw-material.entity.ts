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
import { MaterialCategory } from './material-category.entity';

/**
 * Definition of a raw material. It carries no chemical composition or physical
 * properties: those live in chemical analyses attached to specific batches.
 */
@Entity({ name: 'raw_materials' })
export class RawMaterial {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Steel scrap' })
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @ApiProperty({ example: 'RM-SCRAP-01' })
  @Column({ type: 'varchar', length: 40, unique: true })
  code: string;

  @ApiProperty({ format: 'uuid' })
  @Index('ix_raw_materials_category_id')
  @Column({ name: 'category_id', type: 'uuid' })
  categoryId: string;

  @ApiProperty({ type: () => MaterialCategory })
  @ManyToOne(() => MaterialCategory, (category) => category.materials, {
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'category_id' })
  category: MaterialCategory;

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
