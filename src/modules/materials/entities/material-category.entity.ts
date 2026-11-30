import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RawMaterial } from './raw-material.entity';

/**
 * Free-form category maintained through the API (scrap, pig iron, ferroalloy, ...).
 * No metallurgical categories are seeded: the foundry defines its own.
 */
@Entity({ name: 'material_categories' })
export class MaterialCategory {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Foundry scrap' })
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @ApiProperty({ example: 'SCRAP' })
  @Column({ type: 'varchar', length: 40, unique: true })
  code: string;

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

  @OneToMany(() => RawMaterial, (material) => material.category)
  materials?: RawMaterial[];
}
