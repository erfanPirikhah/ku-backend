import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { randomBytes } from 'crypto';
import request from 'supertest';
import { zipSync, strToU8 } from 'fflate';
import { Operations } from '../src/modules/operations/operations.module';
import { AppModule } from '../src/app.module';
import { configureApp, setupSwagger } from '../src/app.setup';
describe('Operations', () => {
  let app: INestApplication, db: DataSource;
  const token = randomBytes(32).toString('hex'),
    auth = 'Bearer ' + token,
    base = '/api/operations/';
  const previous = process.env.KUREBAN_ADMIN_TOKEN;
  const server = () => request(app.getHttpServer());
  beforeAll(async () => {
    process.env.KUREBAN_ADMIN_TOKEN = token;
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    setupSwagger(app, configureApp(app, app.get(ConfigService)));
    await app.init();
    db = app.get(DataSource);
    if (!String(db.options.database).endsWith('_test')) throw Error('Test DB only');
  });
  afterAll(async () => {
    await app?.close();
    if (previous) process.env.KUREBAN_ADMIN_TOKEN = previous;
    else delete process.env.KUREBAN_ADMIN_TOKEN;
  });
  async function post(path: string, b: object, status = 201) {
    const r = await server()
      .post(base + path)
      .set('Authorization', auth)
      .send(b);
    if (r.status !== status) throw Error(path + ' ' + JSON.stringify(r.body));
    return r.body.data;
  }
  it('checks bearer, roles and validation', async () => {
    await server()
      .get(base + 'products')
      .expect(401);
    await post('roles', { name: 'reader', permissions: ['report.read'] });
    const u = await post('users', {
      username: 'test-reader',
      displayName: 'reader',
      role: 'reader',
      active: true,
    });
    await server()
      .post(base + 'products')
      .set('Authorization', 'Bearer ' + u.token)
      .send({})
      .expect(403);
    await server()
      .get(base + 'products?limit=1')
      .set('Authorization', 'Bearer ' + u.token)
      .expect(200);
    await post('products', { unexpected: true }, 400);
  });
  it('merges secondary role permissions, expires and rotates tokens', async () => {
    await post('roles', { name: 'qa-primary', permissions: [] });
    await post('roles', { name: 'qa-secondary', permissions: ['report.read'] });
    const account = {
      username: 'qa-expiry',
      displayName: 'QA',
      role: 'qa-primary',
      additionalRoles: ['qa-secondary'],
      active: true,
    };
    const user = await post('users', account);
    const get = (key: string) =>
      server()
        .get(base + 'products')
        .set('Authorization', 'Bearer ' + key);
    await get(user.token).expect(200);
    await server()
      .get(base + 'predictions')
      .set('Authorization', 'Bearer ' + user.token)
      .expect(403);
    const expired = await post('users', { ...account, expiresAt: '2000-01-01T00:00:00Z' });
    await get(expired.token).expect(401);
    await get(user.token).expect(401);
  });
  it('executes charge and correction and archives the dossier', async () => {
    if (!String(db.options.database).endsWith('_test')) throw Error('Test DB only');
    await db.query('truncate grades,chemical_elements,furnaces,material_categories cascade');
    const insert = async (sql: string, ...args: string[]) =>
      (await db.query('insert into ' + sql + ' returning id', args))[0].id;
    const gradeId = await insert("grades(name,code) values('fixture','TEST')");
    await insert("chemical_elements(name,symbol) values('fixture','X')");
    const furnaceId = await insert(
      "furnaces(name,code,nominal_capacity_kg) values('fixture','F',10)",
    );
    const category = await insert("material_categories(name,code) values('fixture','A')");
    const materialId = await insert(
      "raw_materials(name,code,category_id) values('fixture','A',$1)",
      category,
    );
    const batchId = await insert(
      "material_batches(material_id,batch_number,initial_quantity_kg,current_quantity_kg,received_at,status) values($1,'b',5,5,current_date,'APPROVED')",
      materialId,
    );
    await insert(
      "inventory_transactions(batch_id,type,quantity_kg,occurred_at,reason) values($1,'IN',5,now(),'fixture')",
      batchId,
    );
    await insert(
      "chemical_analyses(batch_id,element_symbol,percentage,analysis_date,source,validity_status) values($1,'X',10,current_date,'LABORATORY','VALID')",
      batchId,
    );
    const productId = (await post('products', { gradeId, name: 'test', code: 'T' })).id;
    const effective = new Date().toISOString(),
      v = { effective, source: 'fixture' };
    const rev = (k: string, b: object) => post('revisions/' + k, { ...v, ...b });
    const deviceId = (
      await post('devices', {
        furnaceId,
        kind: 'SPECTROMETER',
        name: 'test',
        serial: 'test',
        manufacturer: 'test',
        model: 'test',
        protocol: 'fixture',
      })
    ).id;
    await rev('equipment', { furnaceId, operational: true, scale: null, spectrometer: deviceId });
    await rev('target', { productId, limits: { X: { min: '5', max: '10' } } });
    await rev('policy', { materialId, allowed: true, variable: false });
    const lab = {
      sample: 'test',
      sampled: effective,
      measured: effective,
      values: { X: '10' },
      stage: 'receipt',
      certificate: 'test',
      batchId,
      definitive: true,
    };
    await post('batches/sample', lab);
    await post('batches/sample', lab, 409);
    await rev('qc', { batchId, approved: true, sample: 'test', certificate: 'test' });
    const tripId = (await post('trips', { furnaceId, capacity: '8', code: '1', state: 'test' })).id;
    const create = () => post('melts', { tripId, productId, expected: '1', shift: 'test' });
    const [m, n] = await Promise.all([create(), create()]);
    expect([m.number, n.number].sort()).toEqual([1, 2]);
    const path = 'melts/' + m.id + '/';
    const act = (k: string, b: object, status = 201) => post(path + k, b, status);
    const transition = (status: string) => act('transition', { status, reason: 'test' });
    await act('transition', { status: 'READY', reason: 'test' }, 409);
    expect((await act('calculation', { kind: 'CHARGE' })).body.status).toBe('BLOCKED');
    const plan = [{ materialId, kg: '1', loss: '0', recovery: { X: '1' } }];
    await rev('model', {
      productId,
      furnaceId,
      status: 'APPROVED',
      algorithm: 'NET_MASS_AND_ABSOLUTE_ELEMENT_RECOVERY',
      charge: [plan, plan],
      correction: [plan],
      rules: [],
      deviation: 'BLOCKING',
    });
    const worker = app.get(Operations);
    await worker.refreshAll();
    const latest = async () =>
      (
        await db.query(
          "select * from melt_events where melt_id=$1 and kind='INSTRUCTION' order by seq desc limit 1",
          [m.id],
        )
      )[0];
    const first = await latest();
    expect(first.actor).toBe('system');
    await post('products/amend', { productId, name: 'revised', active: true });
    await post('trips/inspection', { tripId, capacity: '7', wear: 'fixture', reason: 'survey' });
    await worker.refreshAll();
    const order = await latest();
    expect(order.id).not.toBe(first.id);
    expect(order.body.snapshot.capacity).toBe('7.000');
    await worker.refreshAll();
    expect((await latest()).id).toBe(order.id);
    await act('decision', { instructionId: first.id, action: 'APPROVE', reason: 'stale' }, 409);
    const alert = (
      await db.query("select id from melt_events where melt_id=$1 and kind='ALERT'", [m.id])
    )[0];
    await act('resolve', { alertId: alert.id, reason: 'configured' });
    await act('resolve', { alertId: alert.id, reason: 'configured' }, 409);
    expect(order.kind).toBe('INSTRUCTION');
    const replacement = await act('override', {
      instructionId: order.id,
      reason: 'test',
      document: 'fixture',
      alternative: 1,
    });
    async function execute(instructionId: string, charge: boolean) {
      for (const action of ['APPROVE', 'ISSUE'])
        await act('decision', { instructionId, action, reason: 'test' });
      if (charge) {
        await server()
          .post('/api/batches/' + batchId + '/inventory-transactions')
          .set('Authorization', auth)
          .send({ type: 'OUT', quantityKg: 5, reason: 'reservation check' })
          .expect(409);
        await transition('READY');
        await transition('IN_PROGRESS');
      }
      const b = { instructionId, actual: { [batchId]: '1' }, reason: 'test' };
      const attempts = await Promise.all(
        [1, 2].map(() =>
          server()
            .post(base + path + 'execute')
            .set('Authorization', auth)
            .send(b),
        ),
      );
      expect(attempts.map((a) => a.status).sort()).toEqual([201, 409]);
      await act('execute', b, 409);
    }
    await execute(replacement.id, true);
    const now = () => new Date().toISOString();
    const sample = {
      sample: 's',
      sampled: now(),
      measured: now(),
      stage: 'test',
      definitive: true,
    };
    const reading = { ...sample, deviceId, values: { X: '0' } };
    const a = await act('analysis', reading);
    await act('analysis', reading, 409);
    const correct = () => act('calculation', { kind: 'CORRECTION', analysisId: a.id });
    expect((await correct()).body.status).toBe('BLOCKED');
    const weight = { reading: '1', measured: now(), kg: '1', kind: 'ACTUAL' };
    await act('weight', weight);
    await execute((await correct()).id, false);
    const xlsx = zipSync({
      'xl/workbook.xml': strToU8(
        '<workbook><sheets><sheet name="S" r:id="r1"/></sheets></workbook>',
      ),
      'xl/_rels/workbook.xml.rels': strToU8(
        '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
      'xl/worksheets/sheet1.xml': strToU8(
        '<worksheet><sheetData><row><c r="A1"><v>symbol</v></c><c r="B1"><v>value</v></c></row><row><c r="A2"><v>X</v></c><c r="B2"><v>5</v></c></row></sheetData></worksheet>',
      ),
    });
    const preview = await server()
      .post(base + path + 'preview')
      .set('Authorization', auth)
      .attach('file', Buffer.from(xlsx), 'test.xlsx')
      .expect(201);
    await act('confirm', {
      ...sample,
      sample: 's2',
      sampled: now(),
      measured: now(),
      previewId: preview.body.data.id,
    });
    await act('weight', { ...weight, reading: '2', measured: now(), kg: '2', kind: 'FINAL' });
    await transition('COMPLETED');
    await transition('ARCHIVED');
    await act('weight', weight, 409);
    const report = await server()
      .get(base + 'melts/' + m.id)
      .set('Authorization', auth)
      .expect(200);
    const notice = report.body.data.timeline.find((e: any) => e.kind === 'NOTIFICATION');
    await post('roles', { name: 'SENIOR_MANAGER', permissions: ['report.read'] });
    const manager = await post('users', {
      username: 'lead',
      displayName: 'Lead',
      role: 'SENIOR_MANAGER',
      active: true,
    });
    const inbox = await server()
      .get(base + 'notifications')
      .set('Authorization', 'Bearer ' + manager.token)
      .expect(200);
    expect(inbox.body.data.items[0].id).toBe(notice.id);
    await server()
      .post(base + path + 'acknowledge')
      .set('Authorization', 'Bearer ' + manager.token)
      .send({ notificationId: notice.id })
      .expect(201);
    const restricted = await server()
      .get(base + 'melts/' + m.id)
      .set('Authorization', 'Bearer ' + manager.token)
      .expect(200);
    expect(
      restricted.body.data.timeline.find((e: any) => e.kind === 'INSTRUCTION').body.snapshot,
    ).toBeUndefined();
    expect(report.body.data.timeline.map((e: any) => e.kind)).toContain('NOTIFICATION');
    expect(
      (await db.query('select current_quantity_kg from material_batches where id=$1', [batchId]))[0]
        .current_quantity_kg,
    ).toBe('3.000');
    await rev('rule', {
      productId,
      code: 'XMAX',
      name: 'test',
      type: 'LINEAR',
      parameters: { X: '1', max: '10' },
      active: true,
    });
    await rev('model', {
      productId,
      furnaceId,
      status: 'APPROVED',
      algorithm: 'NET_MASS_AND_ABSOLUTE_ELEMENT_RECOVERY',
      charge: [],
      chargePool: plan,
      correction: [],
      rules: ['XMAX'],
      deviation: 'BLOCKING',
      approvalRoles: ['qc', 'manager'],
    });
    const poolOrder = await post('melts/' + n.id + '/calculation', { kind: 'CHARGE' });
    expect(poolOrder.body.result.checks[0].passed).toBe(true);
    for (const role of ['qc', 'manager']) {
      await post('roles', { name: role, permissions: ['instruction.manage', 'charge.approve'] });
      const reviewer = await post('users', {
        role,
        username: role,
        displayName: role,
        active: true,
      });
      const res = await server()
        .post(base + 'melts/' + n.id + '/decision')
        .set('Authorization', 'Bearer ' + reviewer.token)
        .send({ instructionId: poolOrder.id, action: 'APPROVE', reason: 'review' })
        .expect(201);
      expect(res.body.data.kind).toBe(role === 'qc' ? 'SIGNOFF' : 'DECISION');
    }
    await post('melts/'+n.id+'/decision',{instructionId:poolOrder.id,action:'CANCEL',reason:'change'});
    const nextTarget=await rev('target',{productId,limits:{X:{min:'5',max:'10'}}});
    const adopted=await post('melts/'+n.id+'/rebase',{reason:'review'});
    expect(adopted.body.target.id).toBe(nextTarget.id);
    await post('melts/' + n.id + '/transition', { status: 'CANCELLED', reason: 'fixture' });
    await post('trips/close', { tripId });
    for (const resource of [
      'melts',
      'quality',
      'predictions',
      'inspections',
      'compliance?gradeId=' + gradeId + '&furnaceId=' + furnaceId,
      'compliance',
      'consumption',
      'availability',
      'notifications',
      'alerts',
      'pendingQc',
      'audit',
    ]) {
      const r = await server()
        .get(base + resource)
        .set('Authorization', auth)
        .expect(200);
      expect(r.body.data.meta.page).toBe(1);
      if (resource === 'compliance') expect(r.body.data.items[0].compliant).toBe('1');
    }
    const metrics = await server()
      .get(base + 'calibration')
      .set('Authorization', auth)
      .expect(200);
    expect(metrics.body.data.items[0].samples).toBe('2');
    const fresh = (await post('trips', { furnaceId, capacity: '8', code: '2', state: 'new' })).id;
    expect(
      (await post('melts', { tripId: fresh, productId, expected: '1', shift: 'test' })).number,
    ).toBe(1);
  }, 30000);
});
