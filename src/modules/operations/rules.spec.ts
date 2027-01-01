import { evaluate, templates } from './rules';
const r = {
  name: 'test',
  code: 'test',
  source: 'fixture',
  effective: 'test',
  productId: 'fixture',
  type: 'RATIO',
  active: true,
  parameters: { X: '1', denominator: 'Y', max: '2' },
};
it('checks a configured ratio exactly', () =>
  expect(evaluate([r], { X: '0.6', Y: '0.3' })[0].passed).toBe(true));
it('blocks zero denominator', () =>
  expect(() => evaluate([r], { X: '1', Y: '0' })).toThrow('DENOMINATOR'));
it('blocks a missing impurity', () => expect(() => evaluate([r], { Y: '1' })).toThrow('ELEMENT'));
it('combines permitted additives', () =>
  expect(
    [
      ...templates(
        [],
        ['a', 'b', 'c'].map((materialId) => ({ materialId, kg: '1', loss: '0', recovery: {} })),
      ),
    ].map((p) => p.length),
  ).toEqual([1, 1, 1, 2, 2, 2, 3]));
