import { Session, check } from './session';
import { Body, D } from './contracts';
import { Planner } from './planner';
import { ConflictException } from '@nestjs/common';
import { evaluate } from './rules';
import { balance, compare } from './balance';
import { requirePermission } from './access';
export class Workflow {
  readonly planner: Planner;
  constructor(
    readonly s: Session,
    readonly m: any,
    readonly events: any[],
  ) {
    this.planner = new Planner(s, m, events);
  }
  last(kind: string) {
    return [...this.events].reverse().find((e) => e.kind === kind);
  }
  event(kind: string, body: object) {
    return this.s.event(this.m.id, kind, body);
  }
  state(status: string) {
    return this.s.query('update melts set status=$2 where id=$1', this.m.id, status);
  }
  current() {
    const order = this.last('INSTRUCTION');
    const action = [...this.events]
      .reverse()
      .find((e) => e.body.instructionId === order?.id && ['DECISION', 'EXECUTED'].includes(e.kind));
    return {
      order,
      status: action?.kind === 'EXECUTED' ? 'EXECUTE' : (action?.body.action ?? 'PENDING'),
    };
  }
  async refresh() {
    const calc = this.last('CALCULATION');
    if (this.last('TARGET_CHANGED')?.seq > calc?.seq) return;
    if (!calc || calc.seq < (this.last('EXECUTED')?.seq ?? 0)) return;
    const { order, status } = this.current();
    const open = order && ['PENDING', 'APPROVE', 'ISSUE'].includes(status);
    if (!open && (calc.body.status !== 'BLOCKED' || this.last('DECISION')?.seq > calc.seq)) return;
    const request = { ...(open ? order : calc).body.snapshot.request };
    if (request.kind === 'CORRECTION') request.analysisId = this.last('ANALYSIS')?.id;
    if (open) {
      try {
        await this.planner.verify(order);
        return;
      } catch (e) {
        if (!(e instanceof ConflictException)) throw e;
      }
      await this.release(order.id);
      this.events.push(
        await this.event('DECISION', {
          action: 'CANCEL',
          instructionId: order.id,
          reason: 'INPUT_CHANGED',
        }),
      );
      this.m.status = request.kind === 'CHARGE' ? 'DRAFT' : 'WAITING_FOR_CORRECTION';
      await this.state(this.m.status);
    }
    const target = await this.s.latest('target', this.m.product_id);
    if (target && target.id !== this.m.target_id && request.kind === 'CHARGE') {
      await this.event('TARGET_CHANGED', { previous: this.m.details.target, target });
      this.m.target_id = target.id;
      this.m.details.target = target;
      await this.s.query(
        'update melts set target_id=$2,details=$3 where id=$1',
        this.m.id,
        target.id,
        this.m.details,
      );
    }
    const solution = await this.planner.solve(request);
    if (
      !open &&
      !solution.result &&
      JSON.stringify(solution.issues) === JSON.stringify(calc.body.issues) &&
      ['target', 'model', 'equipment', 'analysis', 'weight'].every(
        (k) => solution.snapshot[k]?.id === calc.body.snapshot[k]?.id,
      )
    )
      return;
    await this.event('RECALCULATED', { previous: calc.id, reason: 'INPUT_CHANGED' });
    return this.calculate(request, undefined, solution);
  }
  async rebase(reason: string) {
    const { order, status } = this.current();
    check(
      !order || ['CANCEL', 'REJECT', 'EXECUTE'].includes(status),
      'Cancel open instruction first',
    );
    const target = await this.s.latest('target', this.m.product_id);
    check(target && target.id !== this.m.target_id, 'Target unchanged');
    const previous = this.m.details.target;
    this.m.details.target = target;
    const next = this.last('EXECUTED') ? 'WAITING_FOR_ANALYSIS' : 'DRAFT';
    await this.s.query(
      'update melts set target_id=$2,details=$3,status=$4 where id=$1',
      this.m.id,
      target.id,
      this.m.details,
      next,
    );
    return this.event('TARGET_CHANGED', { previous, target, reason });
  }
  async transition(b: Body<'transition'>) {
    const { order, status } = this.current();
    const from = this.m.status;
    if (b.status === 'CANCELLED') {
      check(from !== 'COMPLETED', 'Already completed');
      if (order) await this.release(order.id);
    } else if (b.status === 'ARCHIVED') check(from === 'COMPLETED', 'Not completed');
    else if (b.status === 'COMPLETED') {
      requirePermission(this.s.actor, 'production.approve');
      const a = this.last('ANALYSIS');
      check(
        from === 'WAITING_FOR_CORRECTION' &&
          a?.body.definitive &&
          a.seq > this.last('EXECUTED')?.seq &&
          ['EXECUTE', 'CANCEL', 'REJECT'].includes(status),
        'Final analysis and closed instructions required',
      );
      check(!a.body.blocked, 'Blocking analysis');
      const target = await this.s.latest('target', this.m.product_id);
      check(target?.id === this.m.target_id, 'Target changed, review required');
      const model = await this.s.latest('model', this.m.product_id + '/' + this.m.furnace_id);
      check(
        model?.body.status === 'APPROVED' && a.body.modelId === model.id,
        'Review current model before closing',
      );
      for (const rule of a.body.rules ?? [])
        check(
          (await this.s.latest('rule', this.m.product_id + '/' + rule.body.code))?.id === rule.id,
          'Rule changed, new analysis required',
        );
      check(
        this.events.some(
          (e) =>
            e.kind === 'WEIGHT' &&
            ['FINAL', 'ACTUAL'].includes(e.body.kind) &&
            e.seq > this.last('EXECUTED').seq,
        ),
        'Missing final weight',
      );
    } else {
      check(
        from === (b.status === 'READY' ? 'DRAFT' : 'READY') && status === 'ISSUE',
        'Issued charge required',
      );
      await this.planner.verify(order);
    }
    await this.state(b.status);
    return this.event(b.status, b);
  }
  async calculate(
    b: Body<'calculation'>,
    override?: Body<'override'>,
    prepared?: Awaited<ReturnType<Planner['solve']>>,
  ) {
    const { order, status } = this.current();
    check(
      this.m.status === (b.kind === 'CHARGE' ? 'DRAFT' : 'WAITING_FOR_CORRECTION'),
      'Invalid calculation stage',
    );
    check(
      !order || ['CANCEL', 'REJECT', 'EXECUTE'].includes(status) || override,
      'Cancel previous instruction first',
    );
    const solution = prepared ?? (await this.planner.solve(b, undefined, override?.alternative));
    const calc = await this.event('CALCULATION', solution);
    if (!solution.result) {
      await this.event('ALERT', {
        severity: 'BLOCKING',
        calculationId: calc.id,
        issues: solution.issues,
      });
      return calc;
    }
    if (override) {
      await this.event('DECISION', {
        action: 'CANCEL',
        instructionId: order.id,
        reason: override.reason,
      });
      await this.event('OVERRIDE', {
        ...override,
        original: order.body.result.lines,
        replacement: solution.result.lines,
        calculationId: calc.id,
        permission: 'production.override',
      });
      await this.event('NOTIFICATION', {
        recipients: solution.snapshot.model.body.notificationRoles ?? [
          'SENIOR_MANAGER',
          'QUALITY_CONTROL_MANAGER',
        ],
        reason: override.reason,
        calculationId: calc.id,
      });
    }
    return this.event('INSTRUCTION', { ...solution, calculationId: calc.id });
  }
  override(b: Body<'override'>) {
    const { order, status } = this.current();
    check(
      order &&
        order.id === b.instructionId &&
        ['PENDING', 'APPROVE'].includes(status) &&
        order.body.index !== b.alternative,
      'Invalid override',
    );
    return this.calculate(order.body.snapshot.request, b);
  }
  release(id: string) {
    return this.s.query(
      'update reservations set released=true where instruction_id=$1 and not released',
      id,
    );
  }
  async decision(b: Body<'decision'>) {
    const { order, status } = this.current();
    check(order && order.id === b.instructionId, 'Not current');
    const charge = order.body.snapshot.request.kind === 'CHARGE';
    requirePermission(this.s.actor, (charge ? 'charge' : 'correction') + '.approve');
    if (b.action === 'CANCEL') {
      check(['PENDING', 'APPROVE', 'ISSUE'].includes(status), 'Already closed');
      await this.release(order.id);
      await this.state(charge ? 'DRAFT' : 'WAITING_FOR_CORRECTION');
    } else if (b.action === 'ISSUE') {
      check(status === 'APPROVE', 'Approval required');
      await this.planner.verify(order);
      for (const l of order.body.result.lines)
        await this.s.query(
          'insert into reservations(instruction_id,batch_id,planned) values($1,$2,$3)',
          order.id,
          l.batchId,
          l.kg,
        );
      await this.event('RESERVED', { instructionId: order.id, lines: order.body.result.lines });
      if (!charge) await this.state('CORRECTION_IN_PROGRESS');
    } else {
      check(status === 'PENDING', 'Not pending');
      if (b.action === 'APPROVE') {
        await this.planner.verify(order);
        const roles: string[] = order.body.snapshot.model.body.approvalRoles ?? [];
        if (roles.length) {
          const approvals = this.events.filter(
            (e) => e.kind === 'SIGNOFF' && e.body.instructionId === order.id,
          );
          check(
            (this.s.actor.roles ?? [this.s.actor.role]).includes(roles[approvals.length]) &&
              !approvals.some((e) => e.actor === this.s.actor.id) &&
              order.actor !== this.s.actor.id,
            'Independent reviewer required',
          );
          const sign = await this.event('SIGNOFF', {
            ...b,
            reviewRole: roles[approvals.length],
            level: approvals.length + 1,
          });
          if (approvals.length + 1 < roles.length) return sign;
        }
      }
    }
    return this.event('DECISION', b);
  }
  async execute(b: Body<'execute'>) {
    const { order, status } = this.current();
    check(
      order &&
        order.id === b.instructionId &&
        status === 'ISSUE' &&
        ['IN_PROGRESS', 'CORRECTION_IN_PROGRESS'].includes(this.m.status),
      'Not executable',
    );
    requirePermission(
      this.s.actor,
      this.m.status === 'IN_PROGRESS' ? 'charge.execute' : 'correction.execute',
    );
    await this.planner.verify(order);
    const lines = order.body.result.lines;
    check(Object.keys(b.actual).length === lines.length, 'Batch mismatch');
    const differences: Record<string, string> = {};
    for (const l of lines) {
      const actual = b.actual[l.batchId];
      check(actual, 'Missing actual');
      differences[l.batchId] = new D(actual).minus(l.kg).toFixed();
      check(new D(actual).lte(l.kg), 'Above reservation');
      await this.planner.batch({ ...l, kg: actual }, order.id, l.batchId);
      const ledger = await this.s.one(
        "insert into inventory_transactions(batch_id,type,quantity_kg,occurred_at,reason,reference_code) values($1,'OUT',$2,now(),$3,$4) returning id",
        l.batchId,
        actual,
        b.reason,
        this.m.id,
      );
      await this.s.query(
        'update reservations set actual=$3,released=true,ledger_id=$4 where instruction_id=$1 and batch_id=$2',
        order.id,
        l.batchId,
        actual,
        ledger.id,
      );
      await this.s.query(
        'update material_batches set current_quantity_kg=current_quantity_kg-$2,updated_at=now() where id=$1',
        l.batchId,
        actual,
      );
    }
    const snapshot = order.body.snapshot;
    const actualPlan = lines.map((l: any) => ({ ...l, kg: b.actual[l.batchId] }));
    const result = balance(
      snapshot.target.body.limits,
      actualPlan,
      snapshot.stock,
      this.m.capacity,
      snapshot.analysis
        ? { kg: snapshot.weight.body.kg, values: snapshot.analysis.body.values }
        : undefined,
      undefined,
      true,
    );
    const checks = evaluate(
      (snapshot.rules ?? []).map((r: any) => r.body),
      result.predicted,
    );
    const comparison = compare(snapshot.target.body.limits, result.predicted);
    await this.event('ACTUAL_BALANCE', { instructionId: order.id, result, comparison, checks });
    if (
      checks.some((r) => !r.passed) ||
      Object.values(comparison).some((v) => ['ABOVE_RANGE', 'BELOW_RANGE'].includes(v))
    )
      await this.event('ALERT', {
        severity: 'BLOCKING',
        reason: 'ACTUAL_DEVIATION',
        instructionId: order.id,
      });
    await this.state('WAITING_FOR_ANALYSIS');
    return this.event('EXECUTED', { ...b, differences });
  }
  async reading(kind: 'weight' | 'analysis' | 'confirm', b: any) {
    check(
      ['WAITING_FOR_ANALYSIS', 'WAITING_FOR_CORRECTION'].includes(this.m.status),
      'Not awaiting readings',
    );
    const eq = (await this.s.latest('equipment', this.m.furnace_id))?.body;
    const since = this.last('EXECUTED').created_at.getTime();
    check(
      eq?.operational && Date.parse(b.measured) >= since && Date.parse(b.measured) <= Date.now(),
      'Invalid equipment or time',
    );
    if (kind === 'weight') {
      check(
        new D(b.kg).lte(this.m.capacity) &&
          ((eq.scale === null && !b.deviceId) || (eq.scale && eq.scale === b.deviceId)),
        'Invalid weight or source',
      );
      if (b.deviceId) requirePermission(this.s.actor, 'device.ingest');
      return this.event('WEIGHT', { ...b, source: b.deviceId ? 'DIRECT_DEVICE' : 'MANUAL' });
    }
    check(
      Date.parse(b.sampled) >= since && Date.parse(b.sampled) <= Date.parse(b.measured),
      'Invalid sample time',
    );
    if (kind === 'confirm') {
      const preview = this.events.find((e) => e.id === b.previewId && e.kind === 'PREVIEW');
      check(
        preview && !this.events.some((e) => e.body.previewId === b.previewId),
        'Invalid preview',
      );
      b.values = preview.body.values;
    } else check(eq.spectrometer && eq.spectrometer === b.deviceId, 'Device mismatch');
    const rows = await this.s.symbols(b.values);
    const comparison = compare(this.m.details.target.body.limits, b.values);
    const deviation = Object.values(comparison).some((v) =>
      ['ABOVE_RANGE', 'BELOW_RANGE', 'INVALID_DATA'].includes(v),
    );
    const model = await this.s.latest('model', this.m.product_id + '/' + this.m.furnace_id);
    const severity = model?.body.status === 'APPROVED' ? model.body.deviation : 'BLOCKING';
    const grade = await this.s.query(
      'select symbol,minimum_percentage,maximum_percentage,target_percentage from grade_element_limits l join chemical_elements e on e.id=l.chemical_element_id where grade_id=$1',
      this.m.details.product.grade_id,
    );
    const gradeLimits = Object.fromEntries(
      grade.map((l) => [
        l.symbol,
        { min: l.minimum_percentage, max: l.maximum_percentage, target: l.target_percentage },
      ]),
    );
    const prediction =
      this.last('ACTUAL_BALANCE')?.body.result.predicted ??
      this.last('INSTRUCTION').body.result.predicted;
    const rules = [];
    for (const code of model?.body.rules ?? []) {
      const rule = await this.s.latest('rule', this.m.product_id + '/' + code);
      rules.push(rule ?? { body: { code, active: false } });
    }
    let checks;
    try {
      checks = evaluate(
        rules.map((r: any) => r.body),
        b.values,
      );
    } catch {
      checks = [{ code: 'INVALID_RULE_INPUT', passed: false }];
    }
    const failed = checks.some((r) => !r.passed);
    if (failed) await this.event('ALERT', { severity: 'BLOCKING', checks, sample: b.sample });
    const delta = Object.fromEntries(
      Object.keys(prediction)
        .filter((k) => b.values[k])
        .map((k) => [k, new D(b.values[k]).minus(prediction[k]).toFixed()]),
    );
    const result = await this.event('ANALYSIS', {
      ...b,
      gradeLimits,
      gradeComparison: compare(gradeLimits, b.values),
      prediction,
      delta,
      sequence: this.events.filter((e) => e.kind === 'ANALYSIS').length + 1,
      source: kind === 'confirm' ? 'EXCEL_IMPORT' : 'DIRECT_DEVICE',
      comparison,
      instructionId: this.last('INSTRUCTION').id,
      rules,
      modelId: model?.id,
      checks,
      blocked:
        failed ||
        Object.values(comparison).includes('INVALID_DATA') ||
        (deviation && severity === 'BLOCKING'),
    });
    for (const r of rows)
      await this.s.query(
        'insert into measurements values($1,$2,$3)',
        result.id,
        r.id,
        b.values[r.symbol],
      );
    if (deviation) await this.event('ALERT', { analysisId: result.id, severity, comparison });
    await this.state('WAITING_FOR_CORRECTION');
    return result;
  }
}
