import { D, Limits, Plan } from './contracts';
export type Composition = Record<string, string>;
export interface Stock {
  id: string;
  material_id: string;
  available: string;
  values: Composition;
  name: string;
  batch_number: string;
  warning?: string;
}
export function compare(limits: Limits, values: Composition) {
  return Object.fromEntries(
    [...new Set([...Object.keys(limits), ...Object.keys(values)])].map((s) => {
      const l = limits[s],
        v = values[s];
      return [
        s,
        !v
          ? 'INVALID_DATA'
          : !l || (!l.min && !l.max)
            ? 'NO_LIMIT_DEFINED'
            : l.min && new D(v).lt(l.min)
              ? 'BELOW_RANGE'
              : l.max && new D(v).gt(l.max)
                ? 'ABOVE_RANGE'
                : 'IN_RANGE',
      ];
    }),
  );
}
// Only evaluate explicitly approved candidate quantities, never extrapolate a recipe.
export function* quantities(plan: Plan, offset = 0, prefix: Plan = []): Generator<Plan> {
  if (offset === 0 && plan.some((l) => l.increments && new D(l.kg).gt(l.increments.ceiling)))
    return;
  if (offset === plan.length) {
    yield prefix;
    return;
  }
  const line = plan[offset];
  let kg = new D(line.kg);
  do {
    if (line.increments && kg.gt(line.increments.ceiling)) break;
    yield* quantities(plan, offset + 1, [...prefix, { ...line, kg: kg.toFixed() }]);
    if (!line.increments) break;
    kg = kg.plus(line.increments.step);
  } while (kg.lte(line.increments.ceiling));
}
export function balance(
  limits: Limits,
  plan: Plan,
  stock: Stock[],
  capacity: string,
  base?: { kg: string; values: Composition },
  expected?: string,
  measured = false,
) {
  const symbols = Object.keys(limits);
  if (!symbols.length) throw Error('MISSING_TARGET');
  let gross = new D(base?.kg ?? 0),
    net = gross;
  const mass: Record<string, InstanceType<typeof D>> = {};
  for (const s of symbols) {
    if (base && !base.values[s]) throw Error('INCOMPLETE_SAMPLE ' + s);
    mass[s] = gross.times(base?.values[s] ?? 0).div(100);
  }
  const lines = plan.map((l) => {
    const b = stock.find((b) => b.material_id === l.materialId);
    if (!b || new D(b.available).lt(l.kg)) throw Error('INSUFFICIENT_STOCK');
    const weight = new D(l.kg);
    gross = gross.plus(weight);
    net = net.plus(weight.times(new D(1).minus(l.loss)));
    const elements: Record<string, unknown> = {};
    let recovered = new D(0);
    for (const s of symbols) {
      if (!b.values[s]) throw Error('MISSING_ANALYSIS ' + s);
      if (!l.recovery[s]) throw Error('MISSING_RECOVERY ' + s);
      const raw = weight.times(b.values[s]).div(100),
        retained = raw.times(l.recovery[s]);
      recovered = recovered.plus(retained);
      mass[s] = mass[s].plus(retained);
      elements[s] = { raw, retained };
    }
    if (recovered.gt(weight.times(new D(1).minus(l.loss)))) throw Error('INCONSISTENT_RECOVERY');
    return {
      ...l,
      batchId: b.id,
      batch: b.batch_number,
      name: b.name,
      warning: b.warning,
      elements,
    };
  });
  if (gross.gt(capacity)) throw Error('CAPACITY');
  if (!net.gt(0) || (expected && !net.eq(expected))) throw Error('WEIGHT_MISMATCH');
  const predicted = Object.fromEntries(
    symbols.map((s) => [s, mass[s].times(100).div(net).toFixed()]),
  );
  if (!measured)
    for (const s of symbols) {
      const { min, max, target } = limits[s],
        v = mass[s].times(100);
      if (
        (min && v.lt(net.times(min))) ||
        (max && v.gt(net.times(max))) ||
        (!min && !max && target && !v.eq(net.times(target)))
      )
        throw Error('OUT_OF_RANGE ' + s);
    }
  return { lines, gross, net, mass, predicted };
}
