import { BadRequestException } from '@nestjs/common';

export interface CompositionLimits {
  minimumPercentage: number | null;
  maximumPercentage: number | null;
  targetPercentage: number | null;
}

function reject(message: string): never {
  throw new BadRequestException({
    statusCode: 400,
    code: 'INVALID_COMPOSITION_LIMIT',
    message,
  });
}

/**
 * Pure validation of one element configuration. Percentages come from the DTO
 * already range-checked (0-100), but the relationships between them are only
 * known once create values or an update merged with the stored row are combined.
 *
 * A one-sided configuration is valid; a row with no limit at all is not, because
 * it would look configured while specifying nothing.
 */
export function validateCompositionLimits(limits: CompositionLimits): void {
  const { minimumPercentage: min, maximumPercentage: max, targetPercentage: target } = limits;

  if (min === null && max === null && target === null) {
    reject(
      'At least one of minimumPercentage, maximumPercentage or targetPercentage is required',
    );
  }

  for (const [field, value] of [
    ['minimumPercentage', min],
    ['maximumPercentage', max],
    ['targetPercentage', target],
  ] as const) {
    if (value !== null && (value < 0 || value > 100)) {
      reject(`${field} must be between 0 and 100`);
    }
  }

  if (min !== null && max !== null && min > max) {
    reject(
      `minimumPercentage (${min}) must not exceed maximumPercentage (${max})`,
    );
  }

  if (target !== null && min !== null && target < min) {
    reject(`targetPercentage (${target}) must not be below minimumPercentage (${min})`);
  }

  if (target !== null && max !== null && target > max) {
    reject(`targetPercentage (${target}) must not exceed maximumPercentage (${max})`);
  }
}
