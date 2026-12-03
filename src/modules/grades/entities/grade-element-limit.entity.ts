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
import { ChemicalElement } from '../../chemical-elements/entities/chemical-element.entity';
import { Grade } from './grade.entity';

/**
 * One chemical composition requirement of a grade for one element.
 *
 * All three percentages are nullable on purpose: a one-sided limit (only minimum,
 * or only maximum) is a valid configuration, and a limit that was never supplied
 * stays NULL rather than being defaulted. At least one of the three is required
 * (database CHECK), so a row always expresses something.
 */
@Entity({ name: 'grade_element_limits' })
@Unique('uq_grade_element_limits_grade_element', ['gradeId', 'chemicalElementId'])
export class GradeElementLimit {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ name: 'grade_id', type: 'uuid' })
  gradeId: string;

  @ApiProperty({ type: () => Grade })
  @ManyToOne(() => Grade, (grade) => grade.compositionLimits, {
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'grade_id' })
  grade: Grade;

  @ApiProperty({ format: 'uuid' })
  @Index('ix_grade_element_limits_element_id')
  @Column({ name: 'chemical_element_id', type: 'uuid' })
  chemicalElementId: string;

  @ApiProperty({ type: () => ChemicalElement })
  @ManyToOne(() => ChemicalElement, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'chemical_element_id' })
  element: ChemicalElement;

  @ApiProperty({ required: false, nullable: true, example: 3.1 })
  @Column({
    name: 'minimum_percentage',
    type: 'numeric',
    precision: 8,
    scale: 4,
    nullable: true,
    transformer: decimalTransformer(4),
  })
  minimumPercentage: number | null;

  @ApiProperty({ required: false, nullable: true, example: 3.5 })
  @Column({
    name: 'maximum_percentage',
    type: 'numeric',
    precision: 8,
    scale: 4,
    nullable: true,
    transformer: decimalTransformer(4),
  })
  maximumPercentage: number | null;

  @ApiProperty({ required: false, nullable: true, example: 3.3 })
  @Column({
    name: 'target_percentage',
    type: 'numeric',
    precision: 8,
    scale: 4,
    nullable: true,
    transformer: decimalTransformer(4),
  })
  targetPercentage: number | null;

  @ApiProperty({ required: false, nullable: true })
  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
