import { ValueTransformer } from 'typeorm';

/**
 * PostgreSQL `numeric` columns are returned as strings to avoid precision loss.
 * Quantities and percentages are exposed as numbers (their scale is bounded by the
 * column definition), so the transformer converts explicitly in both directions.
 */
export function decimalTransformer(scale: number): ValueTransformer {
  return {
    to(value: number | string | null | undefined): string | null {
      if (value === null || value === undefined) return null;
      const numeric = typeof value === 'number' ? value : Number(value);
      return Number.isFinite(numeric) ? numeric.toFixed(scale) : String(value);
    },
    from(value: string | number | null | undefined): number | null {
      if (value === null || value === undefined) return null;
      return typeof value === 'number' ? value : Number(value);
    },
  };
}
