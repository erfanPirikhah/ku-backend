import { roundKg } from '../../common/rounding';
import { InventoryTransactionType } from './enums/inventory-transaction-type.enum';

export { roundKg };

export type InventoryRuleCode = 'INVALID_QUANTITY' | 'INSUFFICIENT_INVENTORY';

/**
 * Raised by the pure inventory rules so they stay independent of HTTP concerns.
 * The service maps each code to a 400 or 409 response.
 */
export class InventoryRuleError extends Error {
  constructor(
    readonly code: InventoryRuleCode,
    message: string,
  ) {
    super(message);
    this.name = 'InventoryRuleError';
  }
}

/** IN and OUT are stored positive; ADJUSTMENT keeps the explicit sign. */
export function signedQuantity(type: InventoryTransactionType, quantityKg: number): number {
  switch (type) {
    case InventoryTransactionType.IN:
      return roundKg(quantityKg);
    case InventoryTransactionType.OUT:
      return roundKg(-quantityKg);
    case InventoryTransactionType.ADJUSTMENT:
      return roundKg(quantityKg);
  }
}

/**
 * IN/OUT must be positive (direction is carried by the type).
 * ADJUSTMENT must be explicitly signed and non-zero.
 */
export function assertValidTransactionQuantity(
  type: InventoryTransactionType,
  quantityKg: number,
): void {
  if (!Number.isFinite(quantityKg)) {
    throw new InventoryRuleError('INVALID_QUANTITY', 'quantityKg must be a finite number');
  }
  if (type === InventoryTransactionType.ADJUSTMENT) {
    if (roundKg(quantityKg) === 0) {
      throw new InventoryRuleError(
        'INVALID_QUANTITY',
        'An ADJUSTMENT must have a positive or negative non-zero quantity',
      );
    }
    return;
  }
  if (quantityKg <= 0) {
    throw new InventoryRuleError(
      'INVALID_QUANTITY',
      `A ${type} transaction must have a positive quantity`,
    );
  }
}

/** Returns the next balance, refusing any movement that would make it negative. */
export function nextBalanceKg(currentKg: number, signedDeltaKg: number): number {
  const next = roundKg(currentKg + signedDeltaKg);
  if (next < 0) {
    throw new InventoryRuleError(
      'INSUFFICIENT_INVENTORY',
      `Insufficient inventory: available ${roundKg(currentKg)} kg, requested ${Math.abs(
        roundKg(signedDeltaKg),
      )} kg`,
    );
  }
  return next;
}
