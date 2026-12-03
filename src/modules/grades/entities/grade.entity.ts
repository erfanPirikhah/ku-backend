import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GradeElementLimit } from './grade-element-limit.entity';

/**
 * A material grade (for example GG25). The grade carries identity data only:
 * chemical composition requirements live in `grade_element_limits`, and any
 * element without a row there is explicitly unconfigured.
 */
@Entity({ name: 'grades' })
export class Grade {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Grey cast iron GG25' })
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @ApiProperty({ example: 'GG25', maxLength: 40 })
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

  @OneToMany(() => GradeElementLimit, (limit) => limit.grade)
  compositionLimits?: GradeElementLimit[];
}
