import {
  Module,
  Logger,
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  SetMetadata,
  applyDecorators,
  Injectable,
  BadRequestException,
  ConflictException,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { DataSource } from 'typeorm';
import { z } from 'zod';
import { Access, Actor, requirePermission } from './access';
import { input, id, str, date } from './contracts';
import { Session, check } from './session';
import { Workflow } from './workflow';
import { workbook } from './workbook';
import { ApiErrorResponseDto } from '../../common/swagger/api-response.dto';

function endpoint(permission: string, summary: string, schema?: z.ZodType, read = false) {
  const row = { type: 'object', additionalProperties: true } as const;
  const event = {
    type: 'object',
    required: ['id', 'melt_id', 'seq', 'kind', 'actor', 'created_at', 'body'],
    properties: {
      id: { type: 'string', format: 'uuid' },
      melt_id: { type: 'string', format: 'uuid' },
      seq: { type: 'integer' },
      kind: { type: 'string' },
      actor: { type: 'string' },
      created_at: { type: 'string', format: 'date-time' },
      body: row,
    },
  };
  const data = read
    ? summary.startsWith('List')
      ? {
          type: 'object',
          required: ['items', 'meta'],
          properties: {
            items: { type: 'array', items: row },
            meta: {
              type: 'object',
              properties: {
                page: { type: 'integer' },
                limit: { type: 'integer' },
                total: { type: 'integer' },
                totalPages: { type: 'integer' },
              },
            },
          },
        }
      : {
          type: 'object',
          required: ['melt', 'timeline'],
          properties: { melt: row, timeline: { type: 'array', items: event } },
        }
    : summary.startsWith('Melt ') || summary.startsWith('Validate')
      ? event
      : row;
  const decorators = [
    SetMetadata('permission', permission),
    ApiOperation({ summary, description: 'Required permission ' + permission }),
    ApiResponse({
      status: read ? 200 : 201,
      schema: {
        type: 'object',
        required: ['success', 'data'],
        properties: { success: { type: 'boolean' }, data: data as any },
      },
    }),
    ...[400, 401, 403, 404, 409, 413, 500].map((status) =>
      ApiResponse({ status, type: ApiErrorResponseDto }),
    ),
  ];
  if (schema)
    decorators.push(
      ApiBody({
        schema: z.toJSONSchema(schema, { target: 'openapi-3.0', unrepresentable: 'any' }) as any,
      }),
    );
  return applyDecorators(...decorators);
}
function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const r = schema.safeParse(value);
  if (!r.success)
    throw new BadRequestException(r.error.issues.map((i) => i.path.join('.') + ' ' + i.message));
  return r.data;
}
@Injectable()
export class Operations {
  constructor(readonly db: DataSource) {}
  private timer?: NodeJS.Timeout;
  private scanning = false;
  onApplicationBootstrap() {
    if (process.env.NODE_ENV !== 'test')
      this.timer = setInterval(
        () => void this.refreshAll().catch((e) => Logger.error(e.message, 'Recalculation')),
        5000,
      );
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async refreshAll() {
    if (this.scanning) return;
    this.scanning = true;
    try {
      const rows = await this.db.query(
        "select id from melts where status in ('DRAFT','READY','IN_PROGRESS','WAITING_FOR_CORRECTION','CORRECTION_IN_PROGRESS') and exists(select from melt_events where melt_id=melts.id and kind='CALCULATION')",
      );
      for (const { id } of rows) {
        try {
          await this.onMelt(
            { id: 'system', role: 'RECALCULATION', permissions: ['melt.calculate'] },
            'melt.calculate',
            id,
            (w) => w.refresh(),
          );
        } catch (e) {
          Logger.error(String(e), 'Recalculation ' + id);
        }
      }
    } finally {
      this.scanning = false;
    }
  }
  async run(actor: Actor, p: string, fn: (s: Session) => Promise<any>) {
    requirePermission(actor, p);
    try {
      return await this.db.transaction(async (db) => {
        await db.query("select set_config('app.actor',$1,true)", [JSON.stringify(actor)]);
        await db.query('select pg_advisory_xact_lock(1764550000004)');
        return fn(new Session(db, actor));
      });
    } catch (e: any) {
      if (['23505', '23503', '23514', '40P01', '40001'].includes(e.code))
        throw new ConflictException('Duplicate, invalid reference or conflicting change');
      throw e;
    }
  }
  onMelt(actor: Actor, p: string, id: string, fn: (w: Workflow) => Promise<any>) {
    return this.run(actor, p, async (s) => {
      const m = await s.one(
        `select m.*,t.capacity,t.furnace_id,(f.is_active and g.is_active and p.active and t.ended is null and f.nominal_capacity_kg>=t.capacity) enabled from melts m join trips t on t.id=m.trip_id join furnaces f on f.id=t.furnace_id join products p on p.id=m.product_id join grades g on g.id=p.grade_id where m.id=$1 for update of m for share of t,f,p,g`,
        id,
      );
      check(
        !['CANCELLED', 'ARCHIVED'].includes(m.status) &&
          (m.status !== 'COMPLETED' || p === 'melt.manage'),
        'Closed melt',
      );
      const events = await s.query('select * from melt_events where melt_id=$1 order by seq', id);
      return fn(new Workflow(s, m, events));
    });
  }
}
const sources = {
  calibration: `select min(e.id::text) id,m.product_id,t.furnace_id,i.body#>>'{snapshot,model,id}' model_id,d.key symbol,count(*) samples,avg(d.value::numeric) bias,avg(abs(d.value::numeric)) mean_absolute_error from melt_events e join melts m on m.id=e.melt_id join trips t on t.id=m.trip_id join melt_events i on i.id=(e.body->>'instructionId')::uuid cross join lateral jsonb_each_text(e.body->'delta') d where e.kind='ANALYSIS' and e.body->>'definitive'='true' group by m.product_id,t.furnace_id,i.body#>>'{snapshot,model,id}',d.key`,
  samples: 'select * from batch_samples',
  inspections:
    "select id,at created_at,current_data->>'id' trip_id,current_data->'details'->'inspection' inspection,actor from op_audit where entity='trips' and current_data->'details'->'inspection' is distinct from previous->'details'->'inspection'",
  predictions: `select e.id,e.melt_id,m.product_id,t.furnace_id,m.trip_id,m.target_id,p.grade_id,e.created_at,e.body->>'sample' sample,e.body->'prediction' predicted,e.body->'values' measured,e.body->'delta' delta,e.body->'checks' checks from melt_events e join melts m on m.id=e.melt_id join trips t on t.id=m.trip_id join products p on p.id=m.product_id where e.kind='ANALYSIS'`,
  pendingQc: `select b.id,b.created_at,b.status,'QC_PENDING' kind,'BLOCKING' severity from material_batches b left join lateral(select body from revisions r where r.batch_id=b.id and kind='qc' and (body->>'effective')::timestamptz<=now() order by version desc limit 1) q on true where q.body->>'approved' is distinct from 'true'`,
  compliance: `with outcomes as (
 select m.product_id,m.id,t.furnace_id,exists(select from melt_events c where c.melt_id=m.id and c.kind='CALCULATION' and c.body#>>'{snapshot,request,kind}'='CORRECTION') corrected,case
 when e.body->>'definitive'='true' and not exists(select from jsonb_each_text(e.body->'comparison') where value='INVALID_DATA')
 and exists(select from jsonb_each_text(e.body->'comparison') where value in ('IN_RANGE','BELOW_RANGE','ABOVE_RANGE'))
 then not exists(select from jsonb_each_text(e.body->'comparison') where value in ('BELOW_RANGE','ABOVE_RANGE')) end as ok
 from melts m join trips t on t.id=m.trip_id join products p on p.id=m.product_id left join lateral(select body from melt_events where melt_id=m.id and kind='ANALYSIS' order by seq desc limit 1)e on true where m.status in ('COMPLETED','ARCHIVED'))
 select product_id id,product_id,furnace_id,count(*) filter(where corrected) corrections,count(*) total,count(ok) evaluated,count(*) filter(where ok) compliant,count(*) filter(where not ok) outside,100::numeric*count(*) filter(where ok)/nullif(count(ok),0) percentage from outcomes group by product_id,furnace_id`,
  products: 'select * from products',
  trips: 'select * from trips',
  devices: 'select * from devices',
  revisions: 'select * from revisions',
  melts:
    'select m.*,p.grade_id,t.furnace_id from melts m join trips t on t.id=m.trip_id join products p on p.id=m.product_id',
  availability:
    "select b.id,b.status,b.current_quantity_kg-coalesce(sum(r.planned),0) available,not exists(select 1 from revisions v where v.batch_id=b.id and v.kind='qc') as new_batch from material_batches b left join reservations r on r.batch_id=b.id and not released group by b.id",
  alerts:
    "select a.*,exists(select from melt_events r where r.melt_id=a.melt_id and r.kind='RESOLVED' and r.body->>'alertId'=a.id::text) resolved from melt_events a where a.kind='ALERT'",
  notifications: "select * from melt_events where kind='NOTIFICATION'",
  audit: 'select * from op_audit',
  users:
    'select id,username,role,display_name,active,expires_at,array(select role from additional_roles a where a.user_id=u.id) additional_roles from op_users u',
  roles: 'select name id,permissions from op_roles',
  consumption:
    'select e.id,e.melt_id,r.*,r.actual-r.planned difference from reservations r join melt_events e on e.id=r.instruction_id',
  quality: `select m.id,m.product_id,e.body->'comparison' comparison,e.body->'blocked' blocked,(select count(*) from melt_events c where c.melt_id=m.id and c.kind='CALCULATION' and c.body#>>'{snapshot,request,kind}'='CORRECTION') corrections from melts m left join lateral(select body from melt_events where melt_id=m.id and kind='ANALYSIS' order by seq desc limit 1)e on true`,
};
const paging = z.strictObject({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['asc', 'desc']).default('desc'),
  status: str.optional(),
  productId: id.optional(),
  tripId: id.optional(),
  gradeId: id.optional(),
  targetId: id.optional(),
  furnaceId: id.optional(),
  from: date.optional(),
  to: date.optional(),
  kind: str.optional(),
  meltId: id.optional(),
});
@ApiBearerAuth()
@ApiTags('operations')
@Controller('operations')
export class OperationsController {
  constructor(private service: Operations) {}
  @Post('melts/:id/rebase')
  @endpoint('product.approve', 'Melt target revision adoption with fresh sampling', input.rebase)
  rebase(
    @Req() req: { actor: Actor },
    @Param('id', ParseUUIDPipe) uuid: string,
    @Body() value: unknown,
  ) {
    const b = parse(input.rebase, value);
    return this.service.onMelt(req.actor, 'product.approve', uuid, (w) => w.rebase(b.reason));
  }
  @Post('batches/sample')
  @endpoint('batch.approve', 'Record batch laboratory sample', input.batchSample)
  recordSample(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.batchSample, value);
    return this.service.run(req.actor, 'batch.approve', (s) => s.batchSample(b));
  }
  @Post('trips/inspection')
  @endpoint('furnace.configure', 'Record lining wear and effective capacity', input.inspection)
  inspect(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.inspection, value);
    return this.service.run(req.actor, 'furnace.configure', (s) =>
      s.one(
        "with changed as (update trips t set capacity=$2, details=jsonb_set(details,'{inspection}',$3::jsonb) where id=$1 and ended is null and $2::numeric<=(select nominal_capacity_kg from furnaces where id=t.furnace_id) returning *) select * from changed",
        b.tripId,
        b.capacity,
        { ...b, at: new Date() },
      ),
    );
  }
  @Post('products/amend')
  @endpoint('product.manage', 'Amend product or deactivate', input.amend)
  amend(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.amend, value);
    return this.service.run(req.actor, 'product.manage', (s) =>
      s.one(
        'with changed as (update products set name=$2,active=$3,notes=coalesce($4,notes) where id=$1 returning *) select * from changed',
        b.productId,
        b.name,
        b.active,
        b.notes,
      ),
    );
  }
  @Post('melts/:id/resolve')
  @endpoint('production.approve', 'Melt alert resolution', input.resolve)
  resolve(
    @Req() req: { actor: Actor },
    @Param('id', ParseUUIDPipe) uuid: string,
    @Body() value: unknown,
  ) {
    const b = parse(input.resolve, value);
    return this.service.onMelt(req.actor, 'production.approve', uuid, async (w) => {
      check(
        w.events.some((e) => e.id === b.alertId && e.kind === 'ALERT') &&
          !w.events.some((e) => e.kind === 'RESOLVED' && e.body.alertId === b.alertId),
        'Unknown or resolved alert',
      );
      return w.event('RESOLVED', b);
    });
  }
  @Post('melts/:id/acknowledge')
  @endpoint('report.read', 'Melt notification receipt', input.acknowledge)
  acknowledge(
    @Req() req: { actor: Actor },
    @Param('id', ParseUUIDPipe) uuid: string,
    @Body() value: unknown,
  ) {
    const b = parse(input.acknowledge, value);
    return this.service.run(req.actor, 'report.read', async (s) => {
      await s.one(
        "select id from melt_events where id=$1 and melt_id=$2 and kind='NOTIFICATION' and (body->'recipients') ?| $3",
        b.notificationId,
        uuid,
        req.actor.roles ?? [req.actor.role],
      );
      check(
        !(
          await s.query(
            "select id from melt_events where melt_id=$1 and kind='ACKNOWLEDGED' and actor=$2 and body->>'notificationId'=$3",
            uuid,
            req.actor.id,
            b.notificationId,
          )
        ).length,
        'Already acknowledged',
      );
      return s.event(uuid, 'ACKNOWLEDGED', b);
    });
  }
  @Post('roles')
  @endpoint('access.manage', 'roles', input.role)
  role(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.role, value);
    return this.service.run(req.actor, 'access.manage', (s) =>
      s.one(
        'insert into op_roles values($1,$2) on conflict(name) do update set permissions=$2 returning *',
        b.name,
        b.permissions,
      ),
    );
  }
  @Post('users')
  @endpoint('access.manage', 'users', input.user)
  user(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.user, value);
    return this.service.run(req.actor, 'access.manage', (s) => s.user(b));
  }
  @Post('products')
  @endpoint('product.manage', 'products', input.product)
  product(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.product, value);
    return this.service.run(req.actor, 'product.manage', (s) =>
      s.one(
        'insert into products(code,name,grade_id,description,notes) values($1,$2,$3,$4,$5) returning *',
        b.code,
        b.name,
        b.gradeId,
        b.description,
        b.notes,
      ),
    );
  }
  @Post('devices')
  @endpoint('furnace.configure', 'devices', input.device)
  device(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.device, value);
    return this.service.run(req.actor, 'furnace.configure', (s) =>
      s.one(
        'insert into devices(furnace_id,kind,serial,details) values($1,$2,$3,$4) returning *',
        b.furnaceId,
        b.kind,
        b.serial,
        b,
      ),
    );
  }
  @Post('revisions/standard')
  @endpoint('grade.configure', 'Publish version of standard', input.standard)
  standard(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.standard, value);
    return this.service.run(req.actor, 'grade.configure', (s) => s.revise('standard', b));
  }
  @Post('revisions/target')
  @endpoint('product.approve', 'Publish version of target', input.target)
  target(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.target, value);
    return this.service.run(req.actor, 'product.approve', (s) => s.revise('target', b));
  }
  @Post('revisions/policy')
  @endpoint('material.configure', 'Publish version of policy', input.policy)
  policy(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.policy, value);
    return this.service.run(req.actor, 'material.configure', (s) => s.revise('policy', b));
  }
  @Post('revisions/equipment')
  @endpoint('furnace.configure', 'Publish version of equipment', input.equipment)
  equipment(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.equipment, value);
    return this.service.run(req.actor, 'furnace.configure', (s) => s.revise('equipment', b));
  }
  @Post('revisions/model')
  @endpoint('model.approve', 'Publish version of model', input.model)
  model(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.model, value);
    return this.service.run(req.actor, 'model.approve', (s) => s.revise('model', b));
  }
  @Post('revisions/rule')
  @endpoint('model.approve', 'Publish version of rule', input.rule)
  rule(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.rule, value);
    return this.service.run(req.actor, 'model.approve', (s) => s.revise('rule', b));
  }
  @Post('revisions/qc')
  @endpoint('batch.approve', 'Publish version of qc', input.qc)
  qc(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.qc, value);
    return this.service.run(req.actor, 'batch.approve', (s) => s.revise('qc', b));
  }
  @Post('trips')
  @endpoint('trip.manage', 'trips', input.trip)
  trip(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.trip, value);
    return this.service.run(req.actor, 'trip.manage', (s) => s.openTrip(b));
  }
  @Post('trips/close')
  @endpoint('trip.manage', 'trips/close', input.close)
  close(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.close, value);
    return this.service.run(req.actor, 'trip.manage', (s) => s.closeTrip(b.tripId));
  }
  @Post('melts')
  @endpoint('melt.create', 'melts', input.melt)
  melt(@Req() req: { actor: Actor }, @Body() value: unknown) {
    const b = parse(input.melt, value);
    return this.service.run(req.actor, 'melt.create', (s) => s.create(b));
  }
  @Post('melts/:id/transition')
  @endpoint('melt.manage', 'Melt transition', input.transition)
  transition(
    @Req() req: { actor: Actor },
    @Body() value: unknown,
    @Param('id', ParseUUIDPipe) uuid: string,
  ) {
    const b = parse(input.transition, value);
    return this.service.onMelt(req.actor, 'melt.manage', uuid, (w) => w.transition(b));
  }
  @Post('melts/:id/calculation')
  @endpoint('melt.calculate', 'Melt calculation', input.calculation)
  calculation(
    @Req() req: { actor: Actor },
    @Body() value: unknown,
    @Param('id', ParseUUIDPipe) uuid: string,
  ) {
    const b = parse(input.calculation, value);
    return this.service.onMelt(req.actor, 'melt.calculate', uuid, (w) => w.calculate(b));
  }
  @Post('melts/:id/override')
  @endpoint('production.override', 'Melt override', input.override)
  override(
    @Req() req: { actor: Actor },
    @Body() value: unknown,
    @Param('id', ParseUUIDPipe) uuid: string,
  ) {
    const b = parse(input.override, value);
    return this.service.onMelt(req.actor, 'production.override', uuid, (w) => w.override(b));
  }
  @Post('melts/:id/decision')
  @endpoint('instruction.manage', 'Melt decision', input.decision)
  decision(
    @Req() req: { actor: Actor },
    @Body() value: unknown,
    @Param('id', ParseUUIDPipe) uuid: string,
  ) {
    const b = parse(input.decision, value);
    return this.service.onMelt(req.actor, 'instruction.manage', uuid, (w) => w.decision(b));
  }
  @Post('melts/:id/execute')
  @endpoint('inventory.consume', 'Melt execute', input.execute)
  execute(
    @Req() req: { actor: Actor },
    @Body() value: unknown,
    @Param('id', ParseUUIDPipe) uuid: string,
  ) {
    const b = parse(input.execute, value);
    return this.service.onMelt(req.actor, 'inventory.consume', uuid, (w) => w.execute(b));
  }
  @Post('melts/:id/weight')
  @endpoint('weight.record', 'Melt weight', input.weight)
  weight(
    @Req() req: { actor: Actor },
    @Body() value: unknown,
    @Param('id', ParseUUIDPipe) uuid: string,
  ) {
    const b = parse(input.weight, value);
    return this.service.onMelt(req.actor, 'weight.record', uuid, (w) => w.reading('weight', b));
  }
  @Post('melts/:id/analysis')
  @endpoint('device.ingest', 'Melt analysis', input.analysis)
  analysis(
    @Req() req: { actor: Actor },
    @Body() value: unknown,
    @Param('id', ParseUUIDPipe) uuid: string,
  ) {
    const b = parse(input.analysis, value);
    return this.service.onMelt(req.actor, 'device.ingest', uuid, (w) => w.reading('analysis', b));
  }
  @Post('melts/:id/confirm')
  @endpoint('analysis.import', 'Melt confirm', input.confirm)
  confirm(
    @Req() req: { actor: Actor },
    @Body() value: unknown,
    @Param('id', ParseUUIDPipe) uuid: string,
  ) {
    const b = parse(input.confirm, value);
    return this.service.onMelt(req.actor, 'analysis.import', uuid, (w) => w.reading('confirm', b));
  }
  @Post('melts/:id/preview')
  @endpoint('analysis.import', 'Validate XLSX and preview percentages')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        sheet: { type: 'string' },
        symbolHeader: { type: 'string' },
        valueHeader: { type: 'string' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 1048576, files: 1, fields: 3, fieldSize: 500 } }),
  )
  preview(
    @Req() req: { actor: Actor },
    @Param('id', ParseUUIDPipe) uuid: string,
    @UploadedFile() file: any,
    @Body() body: unknown,
  ) {
    const opts = parse(
      z.strictObject({
        sheet: str.optional(),
        symbolHeader: str.optional(),
        valueHeader: str.optional(),
      }),
      body,
    );
    if (!file?.originalname?.toLowerCase().endsWith('.xlsx'))
      throw new BadRequestException('XLSX required');
    const values = workbook(file.buffer, opts.sheet, opts.symbolHeader, opts.valueHeader);
    return this.service.onMelt(req.actor, 'analysis.import', uuid, async (w) => {
      await w.s.symbols(values);
      return w.event('PREVIEW', { values, ...opts });
    });
  }
  @Get('melts/:id')
  @endpoint('report.read', 'Melt dossier and ordered timeline', undefined, true)
  async report(@Param('id', ParseUUIDPipe) uuid: string, @Req() req: { actor: Actor }) {
    const s = new Session(this.service.db.manager, req.actor);
    const melt = await s.one('select * from melts where id=$1', uuid);
    const timeline = await s.query('select * from melt_events where melt_id=$1 order by seq', uuid);
    if (!req.actor.permissions.some((p) => ['*', 'report.technical'].includes(p))) {
      delete melt.details.target;
      for (const e of timeline) {
        if (e.kind === 'INSTRUCTION')
          e.body = {
            calculationId: e.body.calculationId,
            lines: e.body.result.lines.map(({ batchId, batch, name, kg, warning }: any) => ({
              batchId,
              batch,
              name,
              kg,
              warning,
            })),
          };
        else if (
          [
            'ACTUAL_BALANCE',
            'OVERRIDE',
            'TARGET_CHANGED',
            'RESERVED',
            'PREVIEW',
            'CALCULATION',
            'ANALYSIS',
            'NOTIFICATION',
          ].includes(e.kind)
        )
          e.body = { status: e.body.status, blocked: e.body.blocked, sample: e.body.sample };
      }
    }
    return { melt, timeline };
  }
  @Get(':resource')
  @endpoint(
    'report.read',
    'List ' +
      Object.keys(sources).join(', ') +
      ' (audit, users and roles also require access.manage)',
    undefined,
    true,
  )
  @applyDecorators(...Object.keys(paging.shape).map((name) => ApiQuery({ name, required: false })))
  async list(
    @Req() req: { actor: Actor },
    @Param('resource') resource: string,
    @Query() query: unknown,
  ) {
    const name = parse(z.enum(Object.keys(sources)), resource) as keyof typeof sources;
    if (['users', 'roles', 'audit'].includes(name)) requirePermission(req.actor, 'access.manage');
    if (['predictions', 'revisions', 'quality', 'samples', 'calibration'].includes(name))
      requirePermission(req.actor, 'report.technical');
    const q = parse(paging, query);
    const where: string[] = [],
      args: unknown[] = [];
    for (const [field, v] of Object.entries({
      status: q.status,
      product_id: q.productId,
      furnace_id: q.furnaceId,
      trip_id: q.tripId,
      grade_id: q.gradeId,
      target_id: q.targetId,
      kind: q.kind,
      melt_id: q.meltId,
    }))
      if (v) where.push("to_jsonb(t)->>'" + field + "'=$" + args.push(v));
    if (q.from) where.push("(to_jsonb(t)->>'created_at')::timestamptz >= $" + args.push(q.from));
    if (q.to) where.push("(to_jsonb(t)->>'created_at')::timestamptz <= $" + args.push(q.to));
    let source = sources[name];
    if (name === 'compliance') {
      const filters = [];
      args.length = 0;
      where.length = 0;
      for (const [field, value] of Object.entries({
        'm.product_id': q.productId,
        't.furnace_id': q.furnaceId,
        'm.trip_id': q.tripId,
        'm.target_id': q.targetId,
        'p.grade_id': q.gradeId,
        'm.id': q.meltId,
        'm.status': q.status,
      }))
        if (value) filters.push(field + '=$' + args.push(value));
      if (q.from) filters.push('m.created_at >= $' + args.push(q.from));
      if (q.to) filters.push('m.created_at <= $' + args.push(q.to));
      if (filters.length)
        source = source.replace(
          'where m.status in',
          'where ' + filters.join(' and ') + ' and m.status in',
        );
    }
    if (name === 'notifications' && !req.actor.permissions.includes('*'))
      where.push("(body->'recipients') ?| $" + args.push(req.actor.roles ?? [req.actor.role]));
    const sql = ' from (' + source + ') t ' + (where.length ? 'where ' + where.join(' and ') : '');
    const [{ total }] = await this.service.db.query('select count(*)::int total' + sql, args);
    const items = await this.service.db.query(
      'select *' +
        sql +
        " order by to_jsonb(t)->>'created_at' " +
        q.sort +
        ',id ' +
        q.sort +
        ' limit ' +
        q.limit +
        ' offset ' +
        (q.page - 1) * q.limit,
      args,
    );
    if (
      name === 'melts' &&
      !req.actor.permissions.some((p) => ['*', 'report.technical'].includes(p))
    )
      for (const item of items) delete item.details.target;
    return {
      items,
      meta: { total, page: q.page, limit: q.limit, totalPages: Math.ceil(total / q.limit) },
    };
  }
}
@Module({
  controllers: [OperationsController],
  providers: [Operations, { provide: APP_GUARD, useClass: Access }],
})
export class OperationsModule {}
