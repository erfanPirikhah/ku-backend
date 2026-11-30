import { InventoryTransactionType } from './enums/inventory-transaction-type.enum';
import {
  assertValidTransactionQuantity,
  InventoryRuleError,
  nextBalanceKg,
  roundKg,
  signedQuantity,
} from './inventory-quantity';

function expectRuleError(callback: () => void, code: string): void {
  try {
    callback();
    throw new Error('Expected an InventoryRuleError');
  } catch (error) {
    expect(error).toBeInstanceOf(InventoryRuleError);
    expect((error as InventoryRuleError).code).toBe(code);
  }
}

describe('inventory quantity rules', () => {
  it('rounds kilograms to the numeric(14,3) scale', () => {
    expect(roundKg(1.23456)).toBe(1.235);
    expect(roundKg(0.0004)).toBe(0);
    expect(roundKg(-2.0005)).toBe(-2.001);
  });

  it('derives the signed ledger delta from the transaction type', () => {
    expect(signedQuantity(InventoryTransactionType.IN, 12.5)).toBe(12.5);
    expect(signedQuantity(InventoryTransactionType.OUT, 12.5)).toBe(-12.5);
    expect(signedQuantity(InventoryTransactionType.ADJUSTMENT, -3.25)).toBe(-3.25);
    expect(signedQuantity(InventoryTransactionType.ADJUSTMENT, 3.25)).toBe(3.25);
  });

  it('requires positive quantities for IN and OUT', () => {
    expect(() => assertValidTransactionQuantity(InventoryTransactionType.IN, 0)).toThrow(
      InventoryRuleError,
    );
    expectRuleError(
      () => assertValidTransactionQuantity(InventoryTransactionType.OUT, 0),
      'INVALID_QUANTITY',
    );
    expectRuleError(
      () => assertValidTransactionQuantity(InventoryTransactionType.IN, -5),
      'INVALID_QUANTITY',
    );
    expectRuleError(
      () => assertValidTransactionQuantity(InventoryTransactionType.OUT, -5),
      'INVALID_QUANTITY',
    );
  });

  it('requires an explicitly signed, non-zero ADJUSTMENT', () => {
    expectRuleError(
      () => assertValidTransactionQuantity(InventoryTransactionType.ADJUSTMENT, 0),
      'INVALID_QUANTITY',
    );
    expectRuleError(
      () => assertValidTransactionQuantity(InventoryTransactionType.ADJUSTMENT, 0.0004),
      'INVALID_QUANTITY',
    );
    expect(() =>
      assertValidTransactionQuantity(InventoryTransactionType.ADJUSTMENT, -0.5),
    ).not.toThrow();
  });

  it('computes the next balance with decimal rounding', () => {
    expect(nextBalanceKg(100, -40)).toBe(60);
    expect(nextBalanceKg(40, -40)).toBe(0);
    expect(nextBalanceKg(0.1, 0.2)).toBe(0.3);
  });

  it('prevents the balance from becoming negative', () => {
    expectRuleError(() => nextBalanceKg(40, -40.001), 'INSUFFICIENT_INVENTORY');
    expectRuleError(() => nextBalanceKg(0, -1), 'INSUFFICIENT_INVENTORY');
  });
});
