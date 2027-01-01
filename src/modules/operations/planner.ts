import { Session, check } from './session';
import { Body, D, Plan } from './contracts';
import { balance, Stock, quantities } from './balance';
import { templates, evaluate } from './rules';
export class PlanningError extends Error {}
function valid(ok: unknown, why: string): asserts ok {
  if (!ok) throw new PlanningError(why);
}
export class Planner {
  constructor(
    private s: Session,
    private m: any,
    private events: any[],
  ) {}
  async batch(line: Plan[number], own?: string, fixed?: string) {
    const { s, m } = this;
    const policy = await s.latest('policy', line.materialId);
    const p: Body<'policy'> = policy?.body;
    if (line.provenance)
      valid(
        ['loss', ...Object.keys(line.recovery)].every(
          (key) => line.provenance?.[key]?.status === 'APPROVED',
        ),
        'UNAPPROVED_COEFFICIENT',
      );
    valid(p?.allowed, 'MATERIAL_NOT_ENABLED');
    valid(
      (!p.products || p.products.includes(m.product_id)) &&
        (!p.furnaces || p.furnaces.includes(m.furnace_id)),
      'RESTRICTED',
    );
    const qty = new D(line.kg);
    valid((!p.min || qty.gte(p.min)) && (!p.max || qty.lte(p.max)), 'LIMIT');
    const rows = await s.query(
      `select b.id,b.material_id,b.batch_number,b.status,r.name,b.current_quantity_kg from material_batches b join raw_materials r on b.material_id=r.id where r.is_active and r.id=$1 and ($2::uuid is null or b.id=$2) order by b.id for update of b for share of r`,
      line.materialId,
      fixed,
    );
    valid(rows.length, 'NO_BATCH');
    const sums = await s.one(
      `select coalesce(sum(coalesce(actual,planned)) filter(where e.melt_id=$2),0) melt,
 coalesce(sum(coalesce(actual,planned)) filter(where actual is null or i.occurred_at>=date_trunc('day',now())),0) daily
 from reservations a join material_batches b on b.id=a.batch_id join melt_events e on e.id=a.instruction_id left join inventory_transactions i on i.id=a.ledger_id
 where b.material_id=$1 and (not released or actual is not null) and a.instruction_id is distinct from $3::uuid`,
      line.materialId,
      m.id,
      own,
    );
    valid(
      (!p.perMelt || qty.plus(sums.melt).lte(p.perMelt)) &&
        (!p.daily || qty.plus(sums.daily).lte(p.daily)),
      'CUMULATIVE_LIMIT',
    );
    const candidates: Stock[] = [];
    const issues: string[] = [];
    for (const row of rows) {
      const qc = await s.latest('qc', row.id);
      const a = await s.query(
        'select distinct on(element_symbol) * from chemical_analyses where batch_id=$1 order by element_symbol,analysis_date desc,created_at desc,id',
        row.id,
      );
      const totals = await s.one(
        'select coalesce(sum(planned) filter(where not released),0) held, coalesce(sum(coalesce(actual,planned)) filter(where actual is not null or not released),0) used from reservations where batch_id=$1 and instruction_id is distinct from $2::uuid',
        row.id,
        own,
      );
      const available = new D(row.current_quantity_kg).minus(totals.held);
      const reason = !qc?.body.approved
        ? 'QC_PENDING'
        : row.status !== 'APPROVED' &&
            !(
              row.status === 'CONDITIONAL' &&
              qc.body.conditionalMax &&
              qty.plus(totals.used).lte(qc.body.conditionalMax)
            )
          ? 'BATCH_RESTRICTED'
          : available.lt(qty)
            ? 'INSUFFICIENT_STOCK'
            : !a.length ||
                a.some((x) => x.validity_status !== 'VALID' || x.created_at > qc.created_at)
              ? 'STALE_OR_INVALID_QC'
              : '';
      if (reason) {
        issues.push(row.id + ' ' + reason);
        continue;
      }
      const values = Object.fromEntries(a.map((x) => [x.element_symbol, x.percentage]));
      if (
        Object.values(values)
          .reduce<InstanceType<typeof D>>((n, v) => n.plus(v as string), new D(0))
          .gt(100)
      ) {
        issues.push('INVALID_TOTAL');
        continue;
      }
      if (
        p.composition &&
        Object.entries(p.composition).some(
          ([k, l]) =>
            !values[k] ||
            (l.min && new D(values[k]).lt(l.min)) ||
            (l.max && new D(values[k]).gt(l.max)),
        )
      ) {
        issues.push('MATERIAL_LIMIT');
        continue;
      }
      candidates.push({
        ...row,
        policy,
        qc,
        analyses: a,
        values,
        warning: p.warning,
        available: available.toFixed(),
      });
    }
    valid(candidates.length, issues.join(', '));
    return candidates;
  }
  async solve(request: Body<'calculation'>, own?: any, alternative?: number) {
    const { s, m, events } = this;
    const model = await s.latest('model', m.product_id + '/' + m.furnace_id);
    const target = await s.latest('target', m.product_id);
    const equipment = await s.latest('equipment', m.furnace_id);
    const snapshot: any = {
      request,
      model,
      target,
      equipment,
      capacity: m.capacity,
      expected: m.expected,
    };
    const issues: string[] = [];
    try {
      valid(!equipment?.body.requireOrder || m.details.order, 'ORDER_REQUIRED');
      valid(m.enabled && equipment?.body.operational, 'FURNACE_OR_PRODUCT_INACTIVE');
      valid(target?.id === m.target_id, 'TARGET_CHANGED');
      const active = await s.query(
        'select symbol from chemical_elements where is_active and symbol=any($1) for share',
        Object.keys(target.body.limits),
      );
      valid(active.length === Object.keys(target.body.limits).length, 'INACTIVE_ELEMENT');
      valid(model?.body.status === 'APPROVED', 'MISSING_APPROVED_MODEL');
      snapshot.rules = [];
      for (const code of model.body.rules) {
        const rule = await s.latest('rule', m.product_id + '/' + code);
        valid(rule?.body.active, 'MISSING_RULE ' + code);
        snapshot.rules.push(rule);
      }
      const correction = request.kind === 'CORRECTION';
      if (correction) {
        const analysis = [...events].reverse().find((e) => e.kind === 'ANALYSIS');
        const weight = [...events]
          .reverse()
          .find((e) => e.kind === 'WEIGHT' && e.body.kind === 'ACTUAL');
        valid(
          analysis && analysis.id === request.analysisId && analysis.body.definitive,
          'LATEST_DEFINITIVE_ANALYSIS_REQUIRED',
        );
        const executed = [...events].reverse().find((e) => e.kind === 'EXECUTED');
        valid(
          weight && weight.seq > executed?.seq && analysis.seq > executed?.seq,
          'FRESH_ANALYSIS_AND_ACTUAL_WEIGHT_REQUIRED',
        );
        snapshot.analysis = analysis;
        snapshot.weight = weight;
      }
      const plans: Plan[] = correction ? model.body.correction : model.body.charge;
      const pool = correction ? model.body.correctionPool : model.body.chargePool;
      valid(plans.length || pool, 'NO_APPROVED_RECIPE');
      let trials = 0;
      let variants = 0;
      let index = -1;
      for (const template of templates(plans, pool)) {
        valid(++index < 1000, 'SEARCH_LIMIT');
        if ((alternative ?? own?.body.index ?? index) !== index) continue;
        for (const plan of quantities(template)) {
          valid(++variants <= 1000, 'SEARCH_LIMIT');
          if (own && plan.some((line, i) => line.kg !== own.body.result.lines[i]?.kg)) continue;
          if (
            !correction &&
            !plan
              .reduce(
                (mass, line) => mass.plus(new D(line.kg).times(new D(1).minus(line.loss))),
                new D(0),
              )
              .eq(m.expected)
          ) {
            if (issues.length < 20) issues.push('WEIGHT_MISMATCH');
            continue;
          }
          try {
            const groups: Stock[][] = [];
            for (const [i, line] of plan.entries())
              groups.push(await this.batch(line, own?.id, own?.body.result.lines[i]?.batchId));
            const positions = groups.map(() => 0);
            do {
              if (++trials > 1000) throw new PlanningError('SEARCH_LIMIT');
              const stock = groups.map((g, i) => g[positions[i]]);
              try {
                const result = balance(
                  target.body.limits,
                  plan,
                  stock,
                  m.capacity,
                  correction
                    ? { kg: snapshot.weight.body.kg, values: snapshot.analysis.body.values }
                    : undefined,
                  correction ? undefined : m.expected,
                );
                const checks = evaluate(
                  snapshot.rules.map((r: any) => r.body),
                  result.predicted,
                );
                const failed = checks.find((r) => !r.passed);
                if (failed) throw Error('RULE_FAILED ' + failed.code);
                return {
                  snapshot: { ...snapshot, stock },
                  index,
                  result: { ...result, checks },
                  issues: [],
                  status: 'PENDING_APPROVAL',
                };
              } catch (e) {
                if (issues.length < 20) issues.push((e as Error).message);
              }
              let j = positions.length - 1;
              while (j >= 0 && ++positions[j] === groups[j].length) {
                positions[j] = 0;
                j--;
              }
              if (j < 0) break;
            } while (true);
          } catch (e) {
            if (!(e instanceof PlanningError)) throw e;
            if (e.message === 'SEARCH_LIMIT') throw e;
            issues.push(e.message);
          }
        }
      }
    } catch (e) {
      if (!(e instanceof PlanningError)) throw e;
      issues.push(e.message);
    }
    return {
      snapshot,
      issues: issues.length ? issues : ['INVALID_ALTERNATIVE'],
      status: 'BLOCKED',
    };
  }
  async verify(order: any) {
    const next = await this.solve(order.body.snapshot.request, order);
    check(next.result, 'Recalculation required: ' + next.issues.join(', '));
    const prev = order.body.snapshot;
    check(
      next.snapshot.capacity === prev.capacity &&
        JSON.stringify(next.snapshot.rules.map((r: any) => r.id)) ===
          JSON.stringify((prev.rules ?? []).map((r: any) => r.id)),
      'Stale capacity or rules',
    );
    for (const k of ['target', 'model', 'equipment', 'analysis', 'weight'])
      check(next.snapshot[k]?.id === prev[k]?.id, 'Stale ' + k);
    next.snapshot.stock.forEach((b: any, i: number) => {
      const old = prev.stock[i];
      check(
        b.qc.id === old.qc.id &&
          b.policy.id === old.policy.id &&
          b.status === old.status &&
          b.available === old.available,
        'Stock or policy changed',
      );
    });
  }
}
