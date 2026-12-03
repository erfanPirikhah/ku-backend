import { roundPercent } from '../../common/rounding';
import { GradeElementLimit } from './entities/grade-element-limit.entity';

export interface GradeElementLimitResponse {
  id: string;
  gradeId: string;
  element: { id: string; name: string; symbol: string; isActive: boolean };
  minimumPercentage: number | null;
  maximumPercentage: number | null;
  targetPercentage: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function gradeElementLimitToResponse(limit: GradeElementLimit): GradeElementLimitResponse {
  return {
    id: limit.id,
    gradeId: limit.gradeId,
    element: {
      id: limit.element.id,
      name: limit.element.name,
      symbol: limit.element.symbol,
      isActive: limit.element.isActive,
    },
    minimumPercentage: limit.minimumPercentage,
    maximumPercentage: limit.maximumPercentage,
    targetPercentage: limit.targetPercentage,
    notes: limit.notes,
    createdAt: limit.createdAt,
    updatedAt: limit.updatedAt,
  };
}

/** A percentage that was not supplied stays null; nothing is defaulted. */
export function normalizePercentage(value: number | null | undefined): number | null {
  return value === null || value === undefined ? null : roundPercent(value);
}
