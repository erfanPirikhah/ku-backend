import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { randomBytes } from 'crypto';
import { Actor, digest } from './access';
import { D, definitions, Body } from './contracts';
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new ConflictException(message);
}
export class Session {
  constructor(
    readonly db: EntityManager,
    readonly actor: Actor,
  ) {}
  query(sql: string, ...args: unknown[]): Promise<any[]> {
    return this.db.query(sql, args);
  }
  async one(sql: string, ...args: unknown[]) {
    const [row] = await this.query(sql, ...args);
    if (!row) throw new NotFoundException('Record not found');
    return row;
  }
  async symbols(values: Record<string, unknown>) {
    const rows = await this.query(
      'select id,symbol from chemical_elements where is_active and symbol=any($1) for share',
      Object.keys(values),
    );
    if (rows.length !== Object.keys(values).length)
      throw new BadRequestException('Unknown or inactive element');
    return rows;
  }
  async latest(kind: string, scope: string) {
    return (
      await this.query(
        "select * from revisions where kind=$1 and scope=$2 and (body->>'effective')::timestamptz<=clock_timestamp() order by version desc limit 1",
        kind,
        scope,
      )
    )[0];
  }
  async revise(kind: keyof typeof definitions, b: any) {
    if (kind === 'target') await this.symbols(b.limits);
    if (kind === 'equipment')
      for (const [device, type] of [
        [b.scale, 'SCALE'],
        [b.spectrometer, 'SPECTROMETER'],
      ])
        if (device)
          await this.one(
            'select id from devices where id=$1 and furnace_id=$2 and kind=$3',
            device,
            b.furnaceId,
            type,
          );
    if (kind === 'qc') {
      await this.one('select id from material_batches where id=$1 for update', b.batchId);
      if (b.approved)
        await this.one(
          "select id from chemical_analyses where batch_id=$1 and validity_status='VALID'",
          b.batchId,
        );
    }
    const scope = [
      b.productId,
      b.materialId,
      b.batchId,
      b.furnaceId,
      b.gradeId,
      kind === 'rule' ? b.code : null,
    ]
      .filter(Boolean)
      .join('/');
    return this.one(
      `insert into revisions(kind,scope,version,actor,body,product_id,material_id,batch_id,furnace_id,grade_id)
 select $1,$2,coalesce(max(version),0)+1,$3,$4,$5,$6,$7,$8,$9 from revisions where kind=$1 and scope=$2 returning *`,
      kind,
      scope,
      this.actor.id,
      b,
      b.productId,
      b.materialId,
      b.batchId,
      b.furnaceId,
      b.gradeId,
    );
  }
  async user(b: Body<'user'>) {
    const token = randomBytes(32).toString('hex');
    const row = await this.one(
      'insert into op_users(username,display_name,role,active,digest,expires_at) values($1,$2,$3,$4,$5,$6) on conflict(username) do update set display_name=$2,role=$3,active=$4,digest=$5,expires_at=$6 returning id,username,role,active',
      b.username,
      b.displayName,
      b.role,
      b.active,
      digest(token),
      b.expiresAt,
    );
    await this.query('delete from additional_roles where user_id=$1', row.id);
    const additionalRoles = [...new Set(b.additionalRoles ?? [])].filter((r) => r !== b.role);
    for (const role of additionalRoles)
      await this.query('insert into additional_roles values($1,$2)', row.id, role);
    return { ...row, token, additionalRoles, expiresAt: b.expiresAt };
  }
  async batchSample(b: Body<'batchSample'>) {
    check(
      Date.parse(b.sampled) <= Date.parse(b.measured) && Date.parse(b.measured) <= Date.now(),
      'Invalid measurement time',
    );
    await this.one('select id from material_batches where id=$1 for update', b.batchId);
    await this.symbols(b.values);
    const row = await this.one(
      'insert into batch_samples(batch_id,sample,body,actor) values($1,$2,$3,$4) returning *',
      b.batchId,
      b.sample,
      b,
      this.actor.id,
    );
    for (const [symbol, value] of Object.entries(b.values))
      await this.query(
        "insert into chemical_analyses(batch_id,element_symbol,percentage,analysis_date,source,validity_status,notes) values($1,$2,$3,$4,'LABORATORY',$5,$6)",
        b.batchId,
        symbol,
        value,
        new Date(b.measured).toISOString().slice(0, 10),
        b.definitive ? 'VALID' : 'PENDING',
        row.id,
      );
    return row;
  }
  async openTrip(b: Body<'trip'>) {
    const f = await this.one(
      'select * from furnaces where id=$1 and is_active for update',
      b.furnaceId,
    );
    check(new D(b.capacity).lte(f.nominal_capacity_kg), 'Capacity exceeds nominal');
    return this.one(
      'insert into trips(furnace_id,code,capacity,details) values($1,$2,$3,$4) returning *',
      f.id,
      b.code,
      b.capacity,
      b,
    );
  }
  async closeTrip(id: string) {
    await this.one('select id from trips where id=$1 and ended is null for update', id);
    check(
      !(
        await this.query(
          "select id from melts where trip_id=$1 and status not in ('COMPLETED','ARCHIVED','CANCELLED')",
          id,
        )
      ).length,
      'Unfinished melts',
    );
    return (
      await this.query('update trips set ended=clock_timestamp() where id=$1 returning *', id)
    )[0][0];
  }
  async create(b: Body<'melt'>) {
    const trip = await this.one(
      'select t.*,f.nominal_capacity_kg from trips t join furnaces f on f.id=t.furnace_id where t.id=$1 and ended is null and f.is_active for update of t',
      b.tripId,
    );
    const product = await this.one(
      'select p.* from products p join grades g on g.id=p.grade_id where p.id=$1 and active and is_active for share',
      b.productId,
    );
    const target = await this.latest('target', product.id);
    check(target, 'Missing product target');
    check(
      new D(b.expected).lte(trip.capacity) && new D(trip.capacity).lte(trip.nominal_capacity_kg),
      'Capacity exceeded',
    );
    const equipment = await this.latest('equipment', trip.furnace_id);
    check(!equipment?.body.requireOrder || b.order, 'Production order required');
    const n = trip.sequence + 1;
    await this.query('update trips set sequence=$2 where id=$1', trip.id, n);
    const melt = await this.one(
      'insert into melts(trip_id,number,code,product_id,target_id,operator,expected,details) values($1,$2,$3,$4,$5,$6,$7,$8) returning *',
      trip.id,
      n,
      trip.id + '-' + n,
      product.id,
      target.id,
      this.actor.id,
      b.expected,
      { ...b, product, trip, target },
    );
    await this.event(melt.id, 'CREATED', b);
    return melt;
  }
  event(id: string, kind: string, body: object) {
    return this.one(
      'insert into melt_events(melt_id,seq,kind,actor,body) select $1,coalesce(max(seq),0)+1,$2,$3,$4 from melt_events where melt_id=$1 returning *',
      id,
      kind,
      this.actor.id,
      { ...body, actorRole: this.actor.role },
    );
  }
}
