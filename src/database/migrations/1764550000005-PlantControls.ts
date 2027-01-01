import { MigrationInterface, QueryRunner } from 'typeorm';
export class PlantControls1764550000005 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`alter table op_users add column expires_at timestamptz;
 create table additional_roles(user_id uuid references op_users,role text references op_roles,primary key(user_id,role));
 create trigger record_change after insert or delete on additional_roles for each row execute function audit_change();
 create table batch_samples(id uuid primary key default gen_random_uuid(),batch_id uuid not null references material_batches,sample text not null,body jsonb not null,actor text not null,created_at timestamptz default clock_timestamp(),unique(batch_id,sample));
 create trigger no_edit before update or delete on batch_samples for each row execute function immutable_record();
 create index active_melt_scan on melts(status) where status not in ('COMPLETED','CANCELLED','ARCHIVED');
 create index revisions_batch on revisions(batch_id,version desc) where batch_id is not null;
 create index event_references on melt_events(melt_id,(body->>'instructionId'));`);
  }
  async down(q: QueryRunner) {
    await q.query(
      'drop index event_references,revisions_batch,active_melt_scan;drop table batch_samples,additional_roles;alter table op_users drop column expires_at',
    );
  }
}
