import { Session, check } from './session';
import { Body, D } from './contracts';
import { Planner } from './planner';
import { compare } from './balance';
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
  async calculate(b: Body<'calculation'>, override?: Body<'override'>) {
    const { order, status } = this.current();
    check(
      this.m.status === (b.kind === 'CHARGE' ? 'DRAFT' : 'WAITING_FOR_CORRECTION'),
      'Invalid calculation stage',
    );
    check(
      !order || ['CANCEL', 'REJECT', 'EXECUTE'].includes(status) || override,
      'Cancel previous instruction first',
    );
    const solution = await this.planner.solve(b, undefined, override?.alternative);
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
        recipients: ['PRODUCTION_MANAGER', 'QUALITY_CONTROL'],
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
      if (b.action === 'APPROVE') await this.planner.verify(order);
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
    const prediction = this.last('INSTRUCTION').body.result.predicted;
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
      blocked:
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
