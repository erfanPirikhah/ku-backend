import { roundPercent } from '../../common/rounding';

/**
 * Element symbols are not validated against a fixed list: any 1-3 letter symbol is
 * accepted and stored upper-cased (C, Si, Mn, Cr, ...). The foundry decides which
 * elements matter; missing elements are never treated as zero.
 */
export function normalizeElementSymbol(value: string): string {
  return value.trim().toUpperCase();
}

export function normalizePercentage(value: number): number {
  return roundPercent(value);
}
