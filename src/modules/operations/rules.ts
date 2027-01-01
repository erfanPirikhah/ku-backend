import { D, Plan, Body } from './contracts';
import { Composition } from './balance';

// Enumerate material subsets by size. The plant defines the pool and dosing grid.
export function* combinations(
  pool: Plan,
  count: number,
  start = 0,
  selected: Plan = [],
): Generator<Plan> {
  if (!count) {
    yield selected;
    return;
  }
  for (let i = start; i <= pool.length - count; i++)
    yield* combinations(pool, count - 1, i + 1, [...selected, pool[i]]);
}
export function* templates(plans: Plan[], pool?: Plan) {
  yield* plans;
  if (pool) for (let size = 1; size <= pool.length; size++) yield* combinations(pool, size);
}
export function evaluate(rules: Body<'rule'>[], values: Composition) {
  return rules.map((r) => {
    const { min, max, denominator, ...weights } = r.parameters;
    if (
      !r.active ||
      !['LINEAR', 'RATIO'].includes(r.type) ||
      (!min && !max) ||
      !Object.keys(weights).length
    )
      throw Error('INVALID_RULE ' + r.code);
    const numeric = (v: string) => {
      if (!/^-?\d{1,12}(\.\d{1,12})?$/.test(v)) throw Error('INVALID_RULE ' + r.code);
      return new D(v);
    };
    const element = (s: string) => {
      if (!/^[A-Z]{1,3}$/.test(s) || !values[s]) throw Error('RULE_ELEMENT ' + s);
      return new D(values[s]);
    };
    const numerator = Object.entries(weights).reduce(
      (a, [s, v]) => a.plus(element(s).times(numeric(v))),
      new D(0),
    );
    const divisor = r.type === 'RATIO' ? element(denominator) : new D(1);
    if (!divisor.gt(0) || (r.type === 'LINEAR' && denominator !== undefined))
      throw Error('INVALID_DENOMINATOR ' + r.code);
    return {
      code: r.code,
      value: numerator.div(divisor).toFixed(),
      passed: !(
        (min && numerator.lt(numeric(min).times(divisor))) ||
        (max && numerator.gt(numeric(max).times(divisor)))
      ),
    };
  });
}
