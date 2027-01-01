import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import supertest from 'supertest';
import { randomBytes } from 'node:crypto';

const apiKey = randomBytes(32).toString('hex');
process.env.KUREBAN_ADMIN_TOKEN = apiKey;
const request = (server: Parameters<typeof supertest>[0]) =>
  supertest.agent(server).set('Authorization', 'Bearer ' + apiKey);
import { AppModule } from '../src/app.module';
import { configureApp, setupSwagger } from '../src/app.setup';

/**
 * Requires PostgreSQL with the Stage 2 migrations applied:
 *   npm run migration:run
 *   npm run test:e2e
 * Every test starts from empty domain tables.
 */
describe('Raw materials, analyses and inventory (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  const base = '/api';

  const server = () => app.getHttpServer();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    const prefix = configureApp(app, app.get(ConfigService));
    setupSwagger(app, prefix);
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(async () => {
    // These tests truncate domain tables: never run them against a real database.
    const database = String((dataSource.options as { database?: string }).database ?? '');
    if (!database.endsWith('_test')) {
      throw new Error(`Refusing to truncate non-test database '${database}'`);
    }
    await dataSource.query(
      'TRUNCATE TABLE inventory_transactions, chemical_analyses, material_batches, raw_materials, material_categories RESTART IDENTITY CASCADE',
    );
  });

  async function createCategory(code = 'SCRAP', name = 'Foundry scrap') {
    const response = await request(server())
      .post(`${base}/material-categories`)
      .send({ name, code });
    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createMaterial(
    categoryId: string,
    code = 'RM-SCRAP-01',
    name = 'Steel scrap',
  ) {
    const response = await request(server())
      .post(`${base}/materials`)
      .send({ name, code, categoryId });
    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createBatch(
    materialId: string,
    overrides: Record<string, unknown> = {},
  ) {
    const response = await request(server())
      .post(`${base}/materials/${materialId}/batches`)
      .send({
        batchNumber: 'B-001',
        initialQuantityKg: 100,
        receivedAt: '2026-11-30',
        status: 'APPROVED',
        ...overrides,
      });
    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function getInventory(batchId: string) {
    const response = await request(server())
      .get(`${base}/batches/${batchId}/inventory`)
      .expect(200);
    return response.body.data;
  }

  async function getHistory(batchId: string) {
    const response = await request(server())
      .get(`${base}/batches/${batchId}/inventory-transactions`)
      .expect(200);
    return response.body.data;
  }

  it('creates, retrieves, lists and deactivates raw materials', async () => {
    const category = await createCategory('SCRAP');

    const created = await request(server())
      .post(`${base}/materials`)
      .send({
        name: ' Steel scrap ',
        code: 'rm-scrap-01',
        categoryId: category.id,
        description: 'Clean foundry scrap',
      })
      .expect(201);

    expect(created.body.success).toBe(true);
    expect(created.body.data).toMatchObject({
      name: 'Steel scrap',
      code: 'RM-SCRAP-01',
      isActive: true,
      category: { id: category.id, code: 'SCRAP' },
    });

    await request(server())
      .get(`${base}/materials/${created.body.data.id}`)
      .expect(200)
      .expect((response) => {
        expect(response.body.data.code).toBe('RM-SCRAP-01');
      });

    const list = await request(server())
      .get(`${base}/materials?search=scrap&isActive=true`)
      .expect(200);
    expect(list.body.data.meta).toMatchObject({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(list.body.data.items).toHaveLength(1);

    const duplicate = await request(server())
      .post(`${base}/materials`)
      .send({ name: 'Other', code: 'RM-SCRAP-01', categoryId: category.id })
      .expect(409);
    expect(duplicate.body.error.code).toBe('RAW_MATERIAL_CODE_TAKEN');

    const missingCategory = await request(server())
      .post(`${base}/materials`)
      .send({
        name: 'Other',
        code: 'RM-OTHER-01',
        categoryId: '00000000-0000-4000-8000-000000000000',
      })
      .expect(404);
    expect(missingCategory.body.error.code).toBe('MATERIAL_CATEGORY_NOT_FOUND');

    const deactivated = await request(server())
      .delete(`${base}/materials/${created.body.data.id}`)
      .expect(200);
    expect(deactivated.body.data.isActive).toBe(false);

    const batchOnInactive = await request(server())
      .post(`${base}/materials/${created.body.data.id}/batches`)
      .send({ batchNumber: 'B-001', initialQuantityKg: 10, receivedAt: '2026-11-30' })
      .expect(409);
    expect(batchOnInactive.body.error.code).toBe('RAW_MATERIAL_INACTIVE');
  });

  it('creates a batch with an opening IN transaction that explains its balance', async () => {
    const category = await createCategory();
    const material = await createMaterial(category.id);
    const batch = await createBatch(material.id, {
      initialQuantityKg: 1000.5,
      status: undefined,
      supplierName: 'Supplier A',
    });

    expect(batch).toMatchObject({
      batchNumber: 'B-001',
      initialQuantityKg: 1000.5,
      currentQuantityKg: 1000.5,
      receivedAt: '2026-11-30',
      status: 'NO_VALID_INFORMATION',
    });

    const inventory = await getInventory(batch.id);
    expect(inventory).toMatchObject({
      currentQuantityKg: 1000.5,
      ledgerQuantityKg: 1000.5,
      consistent: true,
      isApprovedInventory: false,
    });

    const history = await getHistory(batch.id);
    expect(history.meta.total).toBe(1);
    expect(history.items[0]).toMatchObject({
      type: 'IN',
      quantityKg: 1000.5,
      signedQuantityKg: 1000.5,
      referenceCode: 'B-001',
    });
    expect(history.items[0].reason).toContain('Opening inventory');

    const duplicate = await request(server())
      .post(`${base}/materials/${material.id}/batches`)
      .send({ batchNumber: 'B-001', initialQuantityKg: 5, receivedAt: '2026-11-30' })
      .expect(409);
    expect(duplicate.body.error.code).toBe('BATCH_NUMBER_TAKEN');

    const zeroBatch = await createBatch(material.id, {
      batchNumber: 'B-ZERO',
      initialQuantityKg: 0,
    });
    expect(await getHistory(zeroBatch.id)).toMatchObject({ meta: { total: 0 }, items: [] });
    expect(await getInventory(zeroBatch.id)).toMatchObject({
      currentQuantityKg: 0,
      ledgerQuantityKg: 0,
      consistent: true,
    });

    const immutable = await request(server())
      .patch(`${base}/batches/${batch.id}`)
      .send({ initialQuantityKg: 5 })
      .expect(400);
    expect(immutable.body.error.code).toBe('IMMUTABLE_QUANTITY');
  });

  it('records and retrieves chemical analyses without inventing elements', async () => {
    const category = await createCategory();
    const material = await createMaterial(category.id);
    const batch = await createBatch(material.id);

    const carbon = await request(server())
      .post(`${base}/batches/${batch.id}/analyses`)
      .send({
        elementSymbol: 'c',
        percentage: 3.4567,
        analysisDate: '2026-11-29',
        source: 'LABORATORY',
        validityStatus: 'VALID',
      })
      .expect(201);
    expect(carbon.body.data).toMatchObject({
      elementSymbol: 'C',
      percentage: 3.4567,
      validityStatus: 'VALID',
    });

    await request(server())
      .post(`${base}/batches/${batch.id}/analyses`)
      .send({
        elementSymbol: 'Si',
        percentage: 2.1,
        analysisDate: '2026-11-29',
        source: 'SUPPLIER_CERTIFICATE',
        validityStatus: 'VALID',
      })
      .expect(201);

    await request(server())
      .post(`${base}/batches/${batch.id}/analyses`)
      .send({
        elementSymbol: 'S',
        percentage: 0.02,
        analysisDate: '2026-11-28',
        source: 'MANUAL_ENTRY',
        validityStatus: 'INVALID',
      })
      .expect(201);

    const list = await request(server())
      .get(`${base}/batches/${batch.id}/analyses`)
      .expect(200);
    expect(list.body.data.meta.total).toBe(3);
    const elements = list.body.data.items.map((item: { elementSymbol: string }) => item.elementSymbol);
    // Only recorded elements are returned; missing elements are not reported as zero.
    expect(elements.sort()).toEqual(['C', 'S', 'SI']);
    expect(list.body.data.items.every((item: { percentage: unknown }) => typeof item.percentage === 'number')).toBe(true);

    const filtered = await request(server())
      .get(`${base}/batches/${batch.id}/analyses?elementSymbol=c`)
      .expect(200);
    expect(filtered.body.data.meta.total).toBe(1);

    await request(server())
      .get(`${base}/analyses/${carbon.body.data.id}`)
      .expect(200);

    // Validity is mandatory: no default and no assumption.
    await request(server())
      .post(`${base}/batches/${batch.id}/analyses`)
      .send({
        elementSymbol: 'Mn',
        percentage: 0.8,
        analysisDate: '2026-11-29',
        source: 'LABORATORY',
      })
      .expect(400);

    await request(server())
      .post(`${base}/batches/${batch.id}/analyses`)
      .send({
        elementSymbol: 'Mn',
        percentage: 100.5,
        analysisDate: '2026-11-29',
        source: 'LABORATORY',
        validityStatus: 'PENDING',
      })
      .expect(400);

    await request(server())
      .post(`${base}/batches/${batch.id}/analyses`)
      .send({
        elementSymbol: 'Silicon',
        percentage: 2,
        analysisDate: '2026-11-29',
        source: 'LABORATORY',
        validityStatus: 'PENDING',
      })
      .expect(400);

    const missingBatch = await request(server())
      .post(`${base}/batches/00000000-0000-4000-8000-000000000000/analyses`)
      .send({
        elementSymbol: 'P',
        percentage: 0.05,
        analysisDate: '2026-11-29',
        source: 'LABORATORY',
        validityStatus: 'VALID',
      })
      .expect(404);
    expect(missingBatch.body.error.code).toBe('MATERIAL_BATCH_NOT_FOUND');
  });

  it('moves the balance with IN and OUT and refuses negative inventory', async () => {
    const category = await createCategory();
    const material = await createMaterial(category.id);
    const batch = await createBatch(material.id, { initialQuantityKg: 100 });

    const inbound = await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'IN', quantityKg: 25, reason: 'Additional receipt', referenceCode: 'GRN-2' })
      .expect(201);
    expect(inbound.body.data).toMatchObject({ quantityKg: 25, signedQuantityKg: 25 });

    let inventory = await getInventory(batch.id);
    expect(inventory).toMatchObject({ currentQuantityKg: 125, ledgerQuantityKg: 125, consistent: true });

    const outbound = await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'OUT', quantityKg: 40, reason: 'Charged to furnace' })
      .expect(201);
    expect(outbound.body.data.signedQuantityKg).toBe(-40);

    inventory = await getInventory(batch.id);
    expect(inventory).toMatchObject({ currentQuantityKg: 85, ledgerQuantityKg: 85, consistent: true });

    const refused = await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'OUT', quantityKg: 1000, reason: 'Too much' })
      .expect(409);
    expect(refused.body.error.code).toBe('INSUFFICIENT_INVENTORY');

    inventory = await getInventory(batch.id);
    expect(inventory.currentQuantityKg).toBe(85);
    expect(inventory.consistent).toBe(true);

    const history = await getHistory(batch.id);
    expect(history.meta.total).toBe(3);

    // Ledger entries are append-only: no update or delete routes exist.
    await request(server())
      .delete(`${base}/batches/${batch.id}/inventory-transactions/${outbound.body.data.id}`)
      .expect(404);
    await request(server())
      .patch(`${base}/batches/${batch.id}/inventory-transactions/${outbound.body.data.id}`)
      .send({ quantityKg: 1 })
      .expect(404);
  });

  it('applies signed ADJUSTMENT transactions and rejects zero', async () => {
    const category = await createCategory();
    const material = await createMaterial(category.id);
    const batch = await createBatch(material.id, { initialQuantityKg: 100 });

    await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'ADJUSTMENT', quantityKg: 2.5, reason: 'Scale correction' })
      .expect(201);

    const negative = await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'ADJUSTMENT', quantityKg: -3, reason: 'Moisture loss' })
      .expect(201);
    expect(negative.body.data.signedQuantityKg).toBe(-3);

    const inventory = await getInventory(batch.id);
    expect(inventory).toMatchObject({ currentQuantityKg: 99.5, ledgerQuantityKg: 99.5, consistent: true });

    const zero = await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'ADJUSTMENT', quantityKg: 0, reason: 'No change' })
      .expect(400);
    expect(zero.body.error.code).toBe('INVALID_QUANTITY');

    await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'ADJUSTMENT', quantityKg: -1000, reason: 'Impossible correction' })
      .expect(409);

    expect((await getHistory(batch.id)).meta.total).toBe(3);
  });

  it('does not let non-approved batches be consumed', async () => {
    const category = await createCategory();
    const material = await createMaterial(category.id);
    const batch = await createBatch(material.id, {
      initialQuantityKg: 50,
      status: 'QUARANTINE',
    });

    const blocked = await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'OUT', quantityKg: 10, reason: 'Try consume' })
      .expect(409);
    expect(blocked.body.error.code).toBe('BATCH_NOT_APPROVED');

    // Receiving material into quarantine is allowed and still recorded.
    await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'IN', quantityKg: 20, reason: 'Receipt into quarantine' })
      .expect(201);
    expect((await getInventory(batch.id)).currentQuantityKg).toBe(70);

    await request(server())
      .patch(`${base}/batches/${batch.id}`)
      .send({ status: 'APPROVED' })
      .expect(200);

    await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'OUT', quantityKg: 10, reason: 'Consume after approval' })
      .expect(201);
    expect((await getInventory(batch.id)).currentQuantityKg).toBe(60);

    await request(server())
      .patch(`${base}/batches/${batch.id}`)
      .send({ status: 'CONDITIONAL' })
      .expect(200);
    await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'OUT', quantityKg: 5, reason: 'Conditional stock' })
      .expect(409);
  });

  it('keeps the ledger consistent under concurrent OUT transactions', async () => {
    const category = await createCategory();
    const material = await createMaterial(category.id);
    const batch = await createBatch(material.id, { initialQuantityKg: 100 });

    const [first, second] = await Promise.all([
      request(server())
        .post(`${base}/batches/${batch.id}/inventory-transactions`)
        .send({ type: 'OUT', quantityKg: 60, reason: 'Concurrent A' }),
      request(server())
        .post(`${base}/batches/${batch.id}/inventory-transactions`)
        .send({ type: 'OUT', quantityKg: 60, reason: 'Concurrent B' }),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect((await getInventory(batch.id)).currentQuantityKg).toBe(40);
    expect((await getInventory(batch.id)).consistent).toBe(true);
    expect((await getHistory(batch.id)).meta.total).toBe(2);
  });

  it('groups overall inventory by raw material and status', async () => {
    const category = await createCategory('MIXED', 'Mixed materials');
    const approvedMaterial = await createMaterial(category.id, 'RM-A', 'Material A');
    const otherMaterial = await createMaterial(category.id, 'RM-B', 'Material B');
    const emptyMaterial = await createMaterial(category.id, 'RM-C', 'Material C');

    await createBatch(approvedMaterial.id, { batchNumber: 'A-1', initialQuantityKg: 100 });
    await createBatch(approvedMaterial.id, {
      batchNumber: 'A-2',
      initialQuantityKg: 50,
      status: 'QUARANTINE',
    });
    await createBatch(otherMaterial.id, { batchNumber: 'B-1', initialQuantityKg: 30 });
    expect(emptyMaterial.id).toBeDefined();

    const summary = await request(server()).get(`${base}/inventory/summary`).expect(200);
    expect(summary.body.data.unit).toBe('kg');

    const materials = summary.body.data.materials as Array<{
      code: string;
      batchCount: number;
      totalQuantityKg: number;
      approvedQuantityKg: number;
      quantitiesByStatus: Record<string, number>;
    }>;
    expect(materials).toHaveLength(3);

    const a = materials.find((item) => item.code === 'RM-A');
    expect(a).toMatchObject({
      batchCount: 2,
      totalQuantityKg: 150,
      approvedQuantityKg: 100,
      quantitiesByStatus: { APPROVED: 100, QUARANTINE: 50, CONDITIONAL: 0, NO_VALID_INFORMATION: 0 },
    });

    const b = materials.find((item) => item.code === 'RM-B');
    expect(b).toMatchObject({ batchCount: 1, totalQuantityKg: 30, approvedQuantityKg: 30 });

    const c = materials.find((item) => item.code === 'RM-C');
    expect(c).toMatchObject({ batchCount: 0, totalQuantityKg: 0, approvedQuantityKg: 0 });
  });

  it('rejects invalid input and unknown properties', async () => {
    const category = await createCategory();
    const material = await createMaterial(category.id);

    await request(server())
      .post(`${base}/materials/${material.id}/batches`)
      .send({ batchNumber: 'B-NEG', initialQuantityKg: -5, receivedAt: '2026-11-30' })
      .expect(400);

    await request(server())
      .post(`${base}/materials/${material.id}/batches`)
      .send({ batchNumber: 'B-DATE', initialQuantityKg: 5, receivedAt: '2026-02-31' })
      .expect(400);

    await request(server())
      .post(`${base}/materials/${material.id}/batches`)
      .send({
        batchNumber: 'B-STATUS',
        initialQuantityKg: 5,
        receivedAt: '2026-11-30',
        status: 'UNKNOWN',
      })
      .expect(400);

    await request(server())
      .post(`${base}/materials/${material.id}/batches`)
      .send({
        batchNumber: 'B-EXTRA',
        initialQuantityKg: 5,
        receivedAt: '2026-11-30',
        unexpected: true,
      })
      .expect(400);

    await request(server())
      .post(`${base}/materials`)
      .send({ name: 'Bad code', code: 'has space', categoryId: category.id })
      .expect(400);
  });

  it('lists batches with status filters, search and pagination (B1 regression)', async () => {
    const category = await createCategory('LIST', 'Listing');
    const material = await createMaterial(category.id, 'RM-LIST', 'Listing material');

    await createBatch(material.id, {
      batchNumber: 'B-A',
      initialQuantityKg: 10,
      receivedAt: '2026-11-01',
      status: 'APPROVED',
    });
    await createBatch(material.id, {
      batchNumber: 'B-B',
      initialQuantityKg: 20,
      receivedAt: '2026-11-05',
      status: 'QUARANTINE',
      supplierName: 'Supplier Zulu',
    });
    await createBatch(material.id, {
      batchNumber: 'B-C',
      initialQuantityKg: 30,
      receivedAt: '2026-11-03',
      status: 'APPROVED',
      supplierName: 'Supplier Alfa',
    });

    // No filters: newest receipt first, batch number as tie-breaker.
    const all = await request(server())
      .get(`${base}/materials/${material.id}/batches`)
      .expect(200);
    expect(all.body.data.meta).toMatchObject({ page: 1, limit: 20, total: 3, totalPages: 1 });
    expect(all.body.data.items.map((item: { batchNumber: string }) => item.batchNumber)).toEqual([
      'B-B',
      'B-C',
      'B-A',
    ]);
    expect(all.body.data.items[0]).toMatchObject({
      material: { id: material.id, code: 'RM-LIST' },
    });

    // Status filter.
    const approved = await request(server())
      .get(`${base}/materials/${material.id}/batches?status=APPROVED`)
      .expect(200);
    expect(approved.body.data.meta.total).toBe(2);
    expect(approved.body.data.items.map((item: { batchNumber: string }) => item.batchNumber)).toEqual([
      'B-C',
      'B-A',
    ]);

    // Search covers both batch number and supplier name.
    const bySupplier = await request(server())
      .get(`${base}/materials/${material.id}/batches`)
      .query({ search: 'Supplier Zulu' })
      .expect(200);
    expect(bySupplier.body.data.meta.total).toBe(1);
    expect(bySupplier.body.data.items[0].batchNumber).toBe('B-B');

    const byNumber = await request(server())
      .get(`${base}/materials/${material.id}/batches?search=B-C`)
      .expect(200);
    expect(byNumber.body.data.meta.total).toBe(1);

    // Pagination combined with a status filter.
    const page = await request(server())
      .get(`${base}/materials/${material.id}/batches?status=APPROVED&page=2&limit=1`)
      .expect(200);
    expect(page.body.data.meta).toMatchObject({ page: 2, limit: 1, total: 2, totalPages: 2 });
    expect(page.body.data.items).toHaveLength(1);
    expect(page.body.data.items[0].batchNumber).toBe('B-A');

    // A material without batches lists an empty page; an unknown material is a 404.
    const emptyMaterial = await createMaterial(category.id, 'RM-EMPTY', 'Empty material');
    const empty = await request(server())
      .get(`${base}/materials/${emptyMaterial.id}/batches`)
      .expect(200);
    expect(empty.body.data).toMatchObject({ items: [], meta: { total: 0 } });

    await request(server())
      .get(`${base}/materials/00000000-0000-4000-8000-000000000000/batches`)
      .expect(404);
  });

  it('rejects explicit null in PATCH bodies but keeps omitted fields optional (B2 regression)', async () => {
    const category = await createCategory('PATCH', 'Patch category');
    const material = await createMaterial(category.id, 'RM-PATCH', 'Patch material');
    const batch = await createBatch(material.id, { batchNumber: 'B-PATCH' });

    const categoryNull = await request(server())
      .patch(`${base}/material-categories/${category.id}`)
      .send({ name: null })
      .expect(400);
    expect(categoryNull.body.error.code).toBe('BAD_REQUEST');
    expect(categoryNull.body.error.message).toContain('name');
    await request(server())
      .patch(`${base}/material-categories/${category.id}`)
      .send({ isActive: null })
      .expect(400);

    for (const body of [{ name: null }, { code: null }, { categoryId: null }, { isActive: null }]) {
      const response = await request(server())
        .patch(`${base}/materials/${material.id}`)
        .send(body)
        .expect(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
    }

    for (const body of [{ status: null }, { batchNumber: null }, { receivedAt: null }]) {
      const response = await request(server())
        .patch(`${base}/batches/${batch.id}`)
        .send(body)
        .expect(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
    }

    // Omitted fields stay optional: a partial update still works.
    await request(server())
      .patch(`${base}/materials/${material.id}`)
      .send({ description: 'Updated description' })
      .expect(200);
    const cleared = await request(server())
      .patch(`${base}/materials/${material.id}`)
      .send({ description: null })
      .expect(200);
    expect(cleared.body.data).toMatchObject({ description: null, name: 'Patch material' });

    const batchUpdate = await request(server())
      .patch(`${base}/batches/${batch.id}`)
      .send({ notes: null, supplierName: 'Supplier B' })
      .expect(200);
    expect(batchUpdate.body.data).toMatchObject({ notes: null, supplierName: 'Supplier B' });

    // Nothing was corrupted by the rejected requests.
    const unchanged = await request(server())
      .get(`${base}/material-categories/${category.id}`)
      .expect(200);
    expect(unchanged.body.data).toMatchObject({ name: 'Patch category', isActive: true });
  });

  it('accepts a maximum-length batch number in its opening ledger entry (B3 regression)', async () => {
    const category = await createCategory('LENGTH', 'Length category');
    const material = await createMaterial(category.id, 'RM-LENGTH', 'Length material');
    const batchNumber = 'B'.repeat(80);

    const created = await request(server())
      .post(`${base}/materials/${material.id}/batches`)
      .send({ batchNumber, initialQuantityKg: 5, receivedAt: '2026-11-30' })
      .expect(201);
    expect(created.body.data.batchNumber).toHaveLength(80);

    const history = await getHistory(created.body.data.id);
    expect(history.meta.total).toBe(1);
    expect(history.items[0].referenceCode).toBe(batchNumber);
    expect(history.items[0].referenceCode).toHaveLength(80);

    // 81 characters still exceeds the documented API limit.
    await request(server())
      .post(`${base}/materials/${material.id}/batches`)
      .send({ batchNumber: 'B'.repeat(81), initialQuantityKg: 1, receivedAt: '2026-11-30' })
      .expect(400);
  });

  it('applies the documented adjustment policy for every batch status (B4 regression)', async () => {
    const category = await createCategory('POLICY', 'Policy category');
    const material = await createMaterial(category.id, 'RM-POLICY', 'Policy material');

    for (const status of [
      'APPROVED',
      'CONDITIONAL',
      'QUARANTINE',
      'NO_VALID_INFORMATION',
    ] as const) {
      const batch = await createBatch(material.id, {
        batchNumber: `B-${status}`,
        initialQuantityKg: 100,
        status,
      });
      const consumable = status === 'APPROVED';

      // Receipts are allowed in every status.
      await request(server())
        .post(`${base}/batches/${batch.id}/inventory-transactions`)
        .send({ type: 'IN', quantityKg: 10, reason: `Receipt for ${status}` })
        .expect(201);

      // Positive corrections are allowed in every status.
      await request(server())
        .post(`${base}/batches/${batch.id}/inventory-transactions`)
        .send({ type: 'ADJUSTMENT', quantityKg: 2, reason: `Positive correction for ${status}` })
        .expect(201);

      const outbound = await request(server())
        .post(`${base}/batches/${batch.id}/inventory-transactions`)
        .send({ type: 'OUT', quantityKg: 1, reason: `Consumption for ${status}` });
      const negative = await request(server())
        .post(`${base}/batches/${batch.id}/inventory-transactions`)
        .send({ type: 'ADJUSTMENT', quantityKg: -1, reason: `Negative correction for ${status}` });

      if (consumable) {
        expect([outbound.status, negative.status]).toEqual([201, 201]);
      } else {
        expect([outbound.status, negative.status]).toEqual([409, 409]);
        expect(outbound.body.error.code).toBe('BATCH_NOT_APPROVED');
        expect(negative.body.error.code).toBe('BATCH_NOT_APPROVED');
      }

      const inventory = await getInventory(batch.id);
      expect(inventory.currentQuantityKg).toBe(consumable ? 110 : 112);
      expect(inventory.consistent).toBe(true);
    }

    // Negative inventory stays impossible, whatever the status.
    const approved = await createBatch(material.id, {
      batchNumber: 'B-OVERSPEND',
      initialQuantityKg: 10,
      status: 'APPROVED',
    });
    const overspend = await request(server())
      .post(`${base}/batches/${approved.id}/inventory-transactions`)
      .send({ type: 'OUT', quantityKg: 11, reason: 'Overspend' })
      .expect(409);
    expect(overspend.body.error.code).toBe('INSUFFICIENT_INVENTORY');
    expect((await getInventory(approved.id)).currentQuantityKg).toBe(10);
  });

  it('rejects future transaction timestamps but keeps backdating (B5 regression)', async () => {
    const category = await createCategory('DATES', 'Dates category');
    const material = await createMaterial(category.id, 'RM-DATES', 'Dates material');
    const batch = await createBatch(material.id, { initialQuantityKg: 0 });

    const past = await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({
        type: 'IN',
        quantityKg: 5,
        occurredAt: '2026-01-15T08:00:00.000Z',
        reason: 'Backdated receipt',
      })
      .expect(201);
    expect(past.body.data.occurredAt).toBe('2026-01-15T08:00:00.000Z');

    // The current server time is accepted.
    const currentTimestamp = new Date().toISOString();
    await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'IN', quantityKg: 1, occurredAt: currentTimestamp, reason: 'Current receipt' })
      .expect(201);

    const futureTimestamp = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const future = await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'IN', quantityKg: 1, occurredAt: futureTimestamp, reason: 'Future receipt' })
      .expect(400);
    expect(future.body.error.code).toBe('BAD_REQUEST');
    expect(JSON.stringify(future.body.error)).toContain('current server time');

    await request(server())
      .post(`${base}/batches/${batch.id}/inventory-transactions`)
      .send({ type: 'IN', quantityKg: 1, occurredAt: 'not-a-date', reason: 'Invalid date' })
      .expect(400);

    // Rejected requests wrote nothing; the two accepted entries remain.
    const history = await getHistory(batch.id);
    expect(history.meta.total).toBe(2);
    expect((await getInventory(batch.id)).currentQuantityKg).toBe(6);
  });

  it('documents all Stage 2 endpoints in Swagger', async () => {
    const document = await request(server()).get(`${base}/docs-json`).expect(200);
    const paths = document.body.paths as Record<string, Record<string, unknown>>;

    for (const path of [
      '/api/material-categories',
      '/api/material-categories/{id}',
      '/api/materials',
      '/api/materials/{id}',
      '/api/materials/{materialId}/batches',
      '/api/batches/{id}',
      '/api/batches/{batchId}/analyses',
      '/api/analyses/{id}',
      '/api/batches/{batchId}/inventory',
      '/api/batches/{batchId}/inventory-transactions',
      '/api/inventory/summary',
    ]) {
      expect(paths[path]).toBeDefined();
    }

    expect(Object.keys(paths['/api/batches/{batchId}/inventory-transactions']).sort()).toEqual([
      'get',
      'post',
    ]);
  });
});
