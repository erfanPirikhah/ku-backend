import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Catalogue entry for a chemical element. The foundry decides which elements it
 * tracks; nothing is seeded and no composition value is stored here.
 */
@Entity({ name: 'chemical_elements' })
export class ChemicalElement {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Carbon' })
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @ApiProperty({ example: 'C', maxLength: 3, description: 'Unique, upper case, 1-3 letters' })
  @Column({ type: 'varchar', length: 8, unique: true })
  symbol: string;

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
