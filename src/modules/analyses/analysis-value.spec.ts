import { normalizeElementSymbol, normalizePercentage } from './analysis-value';

describe('analysis values', () => {
  it('normalises element symbols without restricting them to a fixed list', () => {
    expect(normalizeElementSymbol(' si ')).toBe('SI');
    expect(normalizeElementSymbol('C')).toBe('C');
    expect(normalizeElementSymbol('mo')).toBe('MO');
    expect(normalizeElementSymbol('V')).toBe('V');
  });

  it('rounds percentages to the numeric(8,4) scale', () => {
    expect(normalizePercentage(2.123456)).toBe(2.1235);
    expect(normalizePercentage(0.00004)).toBe(0);
    expect(normalizePercentage(100)).toBe(100);
  });
});
