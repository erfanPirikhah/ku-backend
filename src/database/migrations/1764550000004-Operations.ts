import { MigrationInterface, QueryRunner } from 'typeorm';
const tracked = [
  'material_categories',
  'raw_materials',
  'material_batches',
  'chemical_analyses',
  'inventory_transactions',
  'grades',
  'grade_element_limits',
  'chemical_elements',
  'furnaces',
  'calculation_parameters',
  'op_roles',
  'op_users',
  'products',
  'trips',
  'melts',
  'reservations',
];
export class Operations1764550000004 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
 CREATE TABLE op_roles(name text primary key, permissions text[] not null);
 CREATE TABLE op_users(id uuid primary key default gen_random_uuid(), username text unique not null, display_name text not null, role text not null references op_roles, active boolean not null default true, digest text unique not null);
 CREATE TABLE products(id uuid primary key default gen_random_uuid(), code text unique not null,name text not null,grade_id uuid not null references grades,description text,notes text, active boolean not null default true);
 CREATE TABLE devices(id uuid primary key default gen_random_uuid(), furnace_id uuid not null references furnaces,kind text not null check(kind in ('SCALE','SPECTROMETER')),serial text unique not null,details jsonb not null);
 CREATE TABLE revisions(id uuid primary key default gen_random_uuid(),kind text not null,scope text not null,version int not null check(version>0),actor text not null,created_at timestamptz not null default clock_timestamp(),body jsonb not null,
 product_id uuid references products,material_id uuid references raw_materials,batch_id uuid references material_batches,furnace_id uuid references furnaces,grade_id uuid references grades, unique(kind,scope,version));
 CREATE TABLE trips(id uuid primary key default gen_random_uuid(),furnace_id uuid not null references furnaces,code text not null,capacity numeric(14,3) not null check(capacity>0),details jsonb not null,started timestamptz not null default now(),ended timestamptz,sequence int not null default 0,unique(furnace_id,code));
 CREATE UNIQUE INDEX one_open_trip on trips(furnace_id) where ended is null;
 CREATE TABLE melts(id uuid primary key default gen_random_uuid(),trip_id uuid not null references trips,number int not null,code text unique not null,product_id uuid not null references products,target_id uuid not null references revisions,operator text not null,expected numeric(14,3) not null check(expected>0),details jsonb not null,created_at timestamptz not null default clock_timestamp(),status text not null default 'DRAFT' check(status in ('DRAFT','READY','IN_PROGRESS','WAITING_FOR_ANALYSIS','WAITING_FOR_CORRECTION','CORRECTION_IN_PROGRESS','COMPLETED','ARCHIVED','CANCELLED')),unique(trip_id,number));
 CREATE INDEX melt_search on melts(product_id,status,created_at);
 CREATE TABLE melt_events(id uuid primary key default gen_random_uuid(),melt_id uuid not null references melts,seq int not null,kind text not null,actor text not null,created_at timestamptz not null default clock_timestamp(),body jsonb not null,unique(melt_id,seq));
 CREATE INDEX event_kind on melt_events(melt_id,kind,seq);
 CREATE UNIQUE INDEX sample_once on melt_events(melt_id,(body->>'sample')) where kind='ANALYSIS';
 CREATE UNIQUE INDEX weight_once on melt_events(melt_id,(body->>'reading')) where kind='WEIGHT';
 CREATE TABLE measurements(event_id uuid references melt_events,element_id uuid references chemical_elements,percentage numeric(14,10) not null check(percentage between 0 and 100),primary key(event_id,element_id));
 CREATE TABLE reservations(instruction_id uuid references melt_events,batch_id uuid references material_batches,planned numeric(14,3) not null check(planned>0),actual numeric(14,3) check(actual>=0),released boolean not null default false,ledger_id uuid unique references inventory_transactions,primary key(instruction_id,batch_id));
 CREATE INDEX reserved_stock on reservations(batch_id) where not released;
 CREATE TABLE op_audit(id bigint generated always as identity primary key,at timestamptz default clock_timestamp(),actor text,entity text,action text,previous jsonb,current_data jsonb);
 CREATE FUNCTION audit_change() returns trigger language plpgsql as $$
 BEGIN
 insert into op_audit(actor,entity,action,previous,current_data) values(current_setting('app.actor',true),tg_table_name,tg_op,to_jsonb(old)-'digest',to_jsonb(new)-'digest');
 return null;
 END $$;
 CREATE FUNCTION immutable_record() returns trigger language plpgsql as $$ BEGIN raise exception 'append only'; END $$;
 CREATE FUNCTION reserved_floor() returns trigger language plpgsql as $$ BEGIN
 IF new.current_quantity_kg < (select coalesce(sum(planned),0) from reservations where batch_id=new.id and not released) THEN raise exception 'reserved inventory' using errcode='23514'; END IF;
 return new; END $$;
 CREATE TRIGGER protect_stock before update of current_quantity_kg on material_batches for each row execute function reserved_floor();
 `);
    for (const t of tracked)
      await q.query(
        'create trigger record_change after insert or update or delete on ' +
          t +
          ' for each row execute function audit_change()',
      );
    for (const t of ['op_audit', 'melt_events', 'revisions', 'measurements', 'devices'])
      await q.query(
        'create trigger no_edit before update or delete on ' +
          t +
          ' for each row execute function immutable_record()',
      );
  }
  async down(q: QueryRunner) {
    for (const t of tracked) await q.query('drop trigger record_change on ' + t);
    await q.query(`drop trigger protect_stock on material_batches;
 drop table reservations,measurements,melt_events,melts,trips,revisions,devices,products,op_users,op_roles,op_audit;
 drop function audit_change(),immutable_record(),reserved_floor();`);
  }
}
