import { balance, compare, quantities } from './balance';
const stock = [
  {
    material_id: 'a',
    id: 'b',
    available: '1',
    name: 'fixture',
    batch_number: 'test',
    values: { X: '10', Y: '1' },
  },
];
const plan = [{ materialId: 'a', kg: '0.1', loss: '0', recovery: { X: '1', Y: '1' } }];
const limits = { X: { max: '10' }, Y: { min: '0.5' } };
it('balances all elements including dilution', () =>
  expect(
    balance(limits, plan, stock, '1', { kg: '0.1', values: { X: '0', Y: '0' } }).predicted,
  ).toEqual({ X: '5', Y: '0.5' }));
it('rejects capacity overflow', () =>
  expect(() => balance(limits, plan, stock, '0.09')).toThrow('CAPACITY'));
it('requires recovery', () =>
  expect(() => balance(limits, [{ ...plan[0], recovery: {} }], stock, '1')).toThrow('RECOVERY'));
it('rejects missing analyses', () =>
  expect(() => balance(limits, plan, [{ ...stock[0], values: {} }], '1')).toThrow('ANALYSIS'));
it('rejects shortage', () => expect(() => balance(limits, plan, [], '1')).toThrow('STOCK'));
it('compares exact decimal bounds', () =>
  expect(compare(limits, { X: '10.0000000001', Y: '0.49', Z: '0' })).toEqual({
    X: 'ABOVE_RANGE',
    Y: 'BELOW_RANGE',
    Z: 'NO_LIMIT_DEFINED',
  }));
it('enumerates only approved decimal increments', () => {
  expect(
    [...quantities([{ ...plan[0], increments: { step: '0.1', ceiling: '0.31' } }])].map(
      (p) => p[0].kg,
    ),
  ).toEqual(['0.1', '0.2', '0.3']);
});
