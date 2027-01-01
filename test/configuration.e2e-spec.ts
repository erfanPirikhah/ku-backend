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
 * Stage 3 configuration modules. Requires PostgreSQL with the Stage 3 migration
 * applied (npm run migration:run) and, like the Stage 2 suite, refuses to run
 * against a database whose name does not end with `_test`.
 *
 * Note: the migration seeds GG25, so a freshly migrated database has that row.
 * Each test starts from empty tables and constructs its own data.
 */
describe('Grades, chemical elements, furnaces and calculation parameters (e2e)', () => {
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
    const database = String((dataSource.options as { database?: string }).database ?? '');
    if (!database.endsWith('_test')) {
      throw new Error(`Refusing to truncate non-test database '${database}'`);
    }
    await dataSource.query(
      'TRUNCATE TABLE calculation_parameters, grade_element_limits, grades, chemical_elements, furnaces RESTART IDENTITY CASCADE',
    );
  });

  async function createGrade(code = 'GG25', name = 'Grey cast iron GG25') {
    const response = await request(server()).post(`${base}/grades`).send({ name, code });
    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createElement(symbol = 'C', name = 'Carbon') {
    const response = await request(server())
      .post(`${base}/chemical-elements`)
      .send({ name, symbol });
    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createFurnace(code = 'FUR-01', nominalCapacityKg = 500) {
    const response = await request(server())
      .post(`${base}/furnaces`)
      .send({ name: `Furnace ${code}`, code, nominalCapacityKg });
    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createParameter(overrides: Record<string, unknown> = {}) {
    const response = await request(server())
      .post(`${base}/calculation-parameters`)
      .send({ code: 'MELT_LOSS_FACTOR', name: 'Melt loss factor', numericValue: 2.5, ...overrides });
    expect(response.status).toBe(201);
    return response.body.data;
  }

  it('creates GG25 as identity data with no invented composition', async () => {
    const created = await request(server())
      .post(`${base}/grades`)
      .send({
        name: ' Grey cast iron GG25 ',
        code: 'gg25',
        description: 'Grade identity only',
      })
      .expect(201);

    expect(created.body.data).toMatchObject({
      name: 'Grey cast iron GG25',
      code: 'GG25',
      description: 'Grade identity only',
      isActive: true,
      // No limits were supplied and none were fabricated.
      compositionLimits: [],
    });
    expect(created.body.data.createdAt).toBeDefined();

    const duplicate = await request(server())
      .post(`${base}/grades`)
      .send({ name: 'Another GG25', code: 'GG25' })
      .expect(409);
    expect(duplicate.body.error.code).toBe('GRADE_CODE_TAKEN');

    const updated = await request(server())
      .patch(`${base}/grades/${created.body.data.id}`)
      .send({ name: 'GG25 grey iron', description: 'Updated' })
      .expect(200);
    expect(updated.body.data).toMatchObject({ name: 'GG25 grey iron', code: 'GG25' });

    const nullName = await request(server())
      .patch(`${base}/grades/${created.body.data.id}`)
      .send({ name: null })
      .expect(400);
    expect(nullName.body.error.code).toBe('BAD_REQUEST');

    const list = await request(server()).get(`${base}/grades?search=gg25&isActive=true`).expect(200);
    expect(list.body.data.meta).toMatchObject({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(list.body.data.items[0]).toMatchObject({ code: 'GG25' });

    const deactivated = await request(server())
      .delete(`${base}/grades/${created.body.data.id}`)
      .expect(200);
    expect(deactivated.body.data.isActive).toBe(false);

    const inactive = await request(server()).get(`${base}/grades?isActive=false`).expect(200);
    expect(inactive.body.data.meta.total).toBe(1);

    const missing = await request(server())
      .get(`${base}/grades/00000000-0000-4000-8000-000000000000`)
      .expect(404);
    expect(missing.body.error.code).toBe('GRADE_NOT_FOUND');
  });

  it('manages chemical elements with unique upper-case symbols', async () => {
    const carbon = await request(server())
      .post(`${base}/chemical-elements`)
      .send({ name: ' Carbon ', symbol: 'c' })
      .expect(201);
    expect(carbon.body.data).toMatchObject({ name: 'Carbon', symbol: 'C', isActive: true });

    await request(server())
      .post(`${base}/chemical-elements`)
      .send({ name: 'Silicon', symbol: 'si' })
      .expect(201);

    const duplicate = await request(server())
      .post(`${base}/chemical-elements`)
      .send({ name: 'Carbon again', symbol: 'C' })
      .expect(409);
    expect(duplicate.body.error.code).toBe('CHEMICAL_ELEMENT_SYMBOL_TAKEN');

    // The symbol format is a format check only; no fixed element list exists.
    await request(server())
      .post(`${base}/chemical-elements`)
      .send({ name: 'Too long', symbol: 'SILICON' })
      .expect(400);
    await request(server())
      .post(`${base}/chemical-elements`)
      .send({ name: 'Digits', symbol: 'C1' })
      .expect(400);

    const list = await request(server())
      .get(`${base}/chemical-elements?isActive=true`)
      .expect(200);
    expect(list.body.data.items.map((item: { symbol: string }) => item.symbol)).toEqual(['C', 'SI']);

    await request(server())
      .patch(`${base}/chemical-elements/${carbon.body.data.id}`)
      .send({ description: 'Primary element' })
      .expect(200);

    const deactivated = await request(server())
      .delete(`${base}/chemical-elements/${carbon.body.data.id}`)
      .expect(200);
    expect(deactivated.body.data.isActive).toBe(false);

    const missing = await request(server())
      .get(`${base}/chemical-elements/00000000-0000-4000-8000-000000000000`)
      .expect(404);
    expect(missing.body.error.code).toBe('CHEMICAL_ELEMENT_NOT_FOUND');
  });

  it('configures, validates and clears grade composition limits', async () => {
    const grade = await createGrade();
    const carbon = await createElement('C', 'Carbon');
    const silicon = await createElement('SI', 'Silicon');

    const carbonLimit = await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({
        chemicalElementId: carbon.id,
        minimumPercentage: 3.1,
        maximumPercentage: 3.5,
        targetPercentage: 3.3,
        notes: 'Foundry-approved range',
      })
      .expect(201);
    expect(carbonLimit.body.data).toMatchObject({
      gradeId: grade.id,
      element: { id: carbon.id, symbol: 'C' },
      minimumPercentage: 3.1,
      maximumPercentage: 3.5,
      targetPercentage: 3.3,
    });

    // A one-sided configuration is valid: max only, minimum stays unconfigured.
    const siliconLimit = await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({ chemicalElementId: silicon.id, maximumPercentage: 2.5 })
      .expect(201);
    expect(siliconLimit.body.data).toMatchObject({
      minimumPercentage: null,
      maximumPercentage: 2.5,
      targetPercentage: null,
    });

    const detail = await request(server()).get(`${base}/grades/${grade.id}`).expect(200);
    expect(detail.body.data.compositionLimits).toHaveLength(2);
    expect(
      detail.body.data.compositionLimits.map((item: { element: { symbol: string } }) => item.element.symbol),
    ).toEqual(['C', 'SI']);

    const listed = await request(server())
      .get(`${base}/grades/${grade.id}/element-limits`)
      .expect(200);
    expect(listed.body.data).toHaveLength(2);

    const duplicate = await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({ chemicalElementId: carbon.id, minimumPercentage: 1 })
      .expect(409);
    expect(duplicate.body.error.code).toBe('GRADE_ELEMENT_LIMIT_EXISTS');

    const missingElement = await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({ chemicalElementId: '00000000-0000-4000-8000-000000000000', minimumPercentage: 1 })
      .expect(404);
    expect(missingElement.body.error.code).toBe('CHEMICAL_ELEMENT_NOT_FOUND');

    const missingGrade = await request(server())
      .post(`${base}/grades/00000000-0000-4000-8000-000000000000/element-limits`)
      .send({ chemicalElementId: carbon.id, minimumPercentage: 1 })
      .expect(404);
    expect(missingGrade.body.error.code).toBe('GRADE_NOT_FOUND');

    // Percentages outside 0-100 are rejected by the DTO.
    await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({ chemicalElementId: silicon.id, maximumPercentage: 100.5 })
      .expect(400);
    await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({ chemicalElementId: silicon.id, minimumPercentage: -1 })
      .expect(400);

    // Relationship rules are rejected with an explicit code.
    const inverted = await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({
        chemicalElementId: silicon.id,
        minimumPercentage: 4,
        maximumPercentage: 3,
      })
      .expect(400);
    expect(inverted.body.error.code).toBe('INVALID_COMPOSITION_LIMIT');

    const targetBelow = await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({
        chemicalElementId: silicon.id,
        minimumPercentage: 3,
        maximumPercentage: 3.5,
        targetPercentage: 2.9,
      })
      .expect(400);
    expect(targetBelow.body.error.code).toBe('INVALID_COMPOSITION_LIMIT');

    const targetAbove = await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({ chemicalElementId: silicon.id, maximumPercentage: 1, targetPercentage: 2 })
      .expect(400);
    expect(targetAbove.body.error.code).toBe('INVALID_COMPOSITION_LIMIT');

    // A row with no configured limit would look configured while specifying nothing.
    const empty = await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({ chemicalElementId: silicon.id })
      .expect(400);
    expect(empty.body.error.code).toBe('INVALID_COMPOSITION_LIMIT');

    // Updating a target outside the stored range is rejected against merged values.
    const badTarget = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/${carbonLimit.body.data.id}`)
      .send({ targetPercentage: 3.9 })
      .expect(400);
    expect(badTarget.body.error.code).toBe('INVALID_COMPOSITION_LIMIT');

    const clearedMinimum = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/${carbonLimit.body.data.id}`)
      .send({ minimumPercentage: null })
      .expect(200);
    expect(clearedMinimum.body.data).toMatchObject({
      minimumPercentage: null,
      maximumPercentage: 3.5,
      targetPercentage: 3.3,
    });

    const removeAll = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/${carbonLimit.body.data.id}`)
      .send({ maximumPercentage: null, targetPercentage: null })
      .expect(400);
    expect(removeAll.body.error.code).toBe('INVALID_COMPOSITION_LIMIT');

    // Deleting the row makes the element unconfigured again, not zero.
    const removed = await request(server())
      .delete(`${base}/grades/${grade.id}/element-limits/${siliconLimit.body.data.id}`)
      .expect(200);
    expect(removed.body.data).toMatchObject({ deleted: true });

    const afterRemoval = await request(server()).get(`${base}/grades/${grade.id}`).expect(200);
    expect(afterRemoval.body.data.compositionLimits).toHaveLength(1);
    expect(
      afterRemoval.body.data.compositionLimits.some(
        (item: { element: { symbol: string } }) => item.element.symbol === 'SI',
      ),
    ).toBe(false);

    await request(server())
      .get(`${base}/grades/${grade.id}/element-limits/00000000-0000-4000-8000-000000000000`)
      .expect(404);
  });

  it('manages furnaces and rejects non-positive capacity', async () => {
    const created = await request(server())
      .post(`${base}/furnaces`)
      .send({ name: ' Induction furnace 1 ', code: 'fur-01', nominalCapacityKg: 500.5 })
      .expect(201);
    expect(created.body.data).toMatchObject({
      name: 'Induction furnace 1',
      code: 'FUR-01',
      nominalCapacityKg: 500.5,
      isActive: true,
    });

    const duplicate = await request(server())
      .post(`${base}/furnaces`)
      .send({ name: 'Duplicate', code: 'FUR-01', nominalCapacityKg: 100 })
      .expect(409);
    expect(duplicate.body.error.code).toBe('FURNACE_CODE_TAKEN');

    for (const capacity of [0, -10]) {
      const invalid = await request(server())
        .post(`${base}/furnaces`)
        .send({ name: 'Zero', code: `FUR-Z${capacity}`, nominalCapacityKg: capacity })
        .expect(400);
      expect(invalid.body.error.code).toBe('BAD_REQUEST');
    }

    const updated = await request(server())
      .patch(`${base}/furnaces/${created.body.data.id}`)
      .send({ name: 'Furnace A', nominalCapacityKg: 750 })
      .expect(200);
    expect(updated.body.data).toMatchObject({ name: 'Furnace A', nominalCapacityKg: 750 });

    await request(server())
      .patch(`${base}/furnaces/${created.body.data.id}`)
      .send({ nominalCapacityKg: 0 })
      .expect(400);

    const list = await request(server()).get(`${base}/furnaces?isActive=true`).expect(200);
    expect(list.body.data.meta.total).toBe(1);

    const deactivated = await request(server())
      .delete(`${base}/furnaces/${created.body.data.id}`)
      .expect(200);
    expect(deactivated.body.data.isActive).toBe(false);

    const missing = await request(server())
      .get(`${base}/furnaces/00000000-0000-4000-8000-000000000000`)
      .expect(404);
    expect(missing.body.error.code).toBe('FURNACE_NOT_FOUND');
  });

  it('stores calculation parameters with an explicit value and scoped uniqueness', async () => {
    const grade = await createGrade();
    const otherGrade = await createGrade('GG30', 'Grey cast iron GG30');
    const furnace = await createFurnace();

    const global = await createParameter();
    expect(global).toMatchObject({
      code: 'MELT_LOSS_FACTOR',
      numericValue: 2.5,
      unit: null,
      gradeId: null,
      grade: null,
      furnaceId: null,
      furnace: null,
    });

    // A missing value is a validation error, never a stored zero.
    const missingValue = await request(server())
      .post(`${base}/calculation-parameters`)
      .send({ code: 'NO_VALUE', name: 'No value' })
      .expect(400);
    expect(missingValue.body.error.code).toBe('BAD_REQUEST');

    // Same code in a different scope is allowed.
    const scoped = await createParameter({ gradeId: grade.id, unit: '%' });
    expect(scoped.grade).toMatchObject({ id: grade.id, code: 'GG25' });

    const furnaceScoped = await createParameter({ furnaceId: furnace.id });
    expect(furnaceScoped.furnace).toMatchObject({ id: furnace.id, code: 'FUR-01' });

    // Duplicate within the same scope is rejected.
    const duplicateGlobal = await request(server())
      .post(`${base}/calculation-parameters`)
      .send({ code: 'MELT_LOSS_FACTOR', name: 'Duplicate', numericValue: 1 })
      .expect(409);
    expect(duplicateGlobal.body.error.code).toBe('CALCULATION_PARAMETER_CODE_TAKEN');

    const duplicateScoped = await request(server())
      .post(`${base}/calculation-parameters`)
      .send({
        code: 'MELT_LOSS_FACTOR',
        name: 'Duplicate',
        numericValue: 1,
        gradeId: grade.id,
      })
      .expect(409);
    expect(duplicateScoped.body.error.code).toBe('CALCULATION_PARAMETER_CODE_TAKEN');

    const missingGrade = await request(server())
      .post(`${base}/calculation-parameters`)
      .send({
        code: 'UNKNOWN_GRADE',
        name: 'Unknown grade',
        numericValue: 1,
        gradeId: '00000000-0000-4000-8000-000000000000',
      })
      .expect(404);
    expect(missingGrade.body.error.code).toBe('GRADE_NOT_FOUND');

    const missingFurnace = await request(server())
      .post(`${base}/calculation-parameters`)
      .send({
        code: 'UNKNOWN_FURNACE',
        name: 'Unknown furnace',
        numericValue: 1,
        furnaceId: '00000000-0000-4000-8000-000000000000',
      })
      .expect(404);
    expect(missingFurnace.body.error.code).toBe('FURNACE_NOT_FOUND');

    // Filters: exact code, active flag, grade and furnace scope.
    const all = await request(server()).get(`${base}/calculation-parameters`).expect(200);
    expect(all.body.data.meta.total).toBe(3);

    const byCode = await request(server())
      .get(`${base}/calculation-parameters?code=melt_loss_factor`)
      .expect(200);
    expect(byCode.body.data.meta.total).toBe(3);

    const byGrade = await request(server())
      .get(`${base}/calculation-parameters`)
      .query({ gradeId: grade.id })
      .expect(200);
    expect(byGrade.body.data.meta.total).toBe(1);
    expect(byGrade.body.data.items[0].gradeId).toBe(grade.id);

    const byFurnace = await request(server())
      .get(`${base}/calculation-parameters`)
      .query({ furnaceId: furnace.id })
      .expect(200);
    expect(byFurnace.body.data.meta.total).toBe(1);

    // Update, including moving a parameter into a scope and clearing it again.
    const updated = await request(server())
      .patch(`${base}/calculation-parameters/${global.id}`)
      .send({ numericValue: 3.25, unit: 'kg', description: 'Approved by foundry' })
      .expect(200);
    expect(updated.body.data).toMatchObject({
      numericValue: 3.25,
      unit: 'kg',
      description: 'Approved by foundry',
    });

    const nullValue = await request(server())
      .patch(`${base}/calculation-parameters/${global.id}`)
      .send({ numericValue: null })
      .expect(400);
    expect(nullValue.body.error.code).toBe('BAD_REQUEST');

    const moved = await request(server())
      .patch(`${base}/calculation-parameters/${global.id}`)
      .send({ gradeId: otherGrade.id })
      .expect(200);
    expect(moved.body.data.gradeId).toBe(otherGrade.id);

    const cleared = await request(server())
      .patch(`${base}/calculation-parameters/${global.id}`)
      .send({ gradeId: null })
      .expect(200);
    expect(cleared.body.data.gradeId).toBeNull();

    const deactivated = await request(server())
      .delete(`${base}/calculation-parameters/${scoped.id}`)
      .expect(200);
    expect(deactivated.body.data.isActive).toBe(false);

    const inactive = await request(server())
      .get(`${base}/calculation-parameters?isActive=false`)
      .expect(200);
    expect(inactive.body.data.meta.total).toBe(1);

    const missing = await request(server())
      .get(`${base}/calculation-parameters/00000000-0000-4000-8000-000000000000`)
      .expect(404);
    expect(missing.body.error.code).toBe('CALCULATION_PARAMETER_NOT_FOUND');
  });

  it('merges PATCH updates against the stored composition limit', async () => {
    const grade = await createGrade();
    const otherGrade = await createGrade('GG30', 'Grey cast iron GG30');

    async function configureLimit(symbol: string, body: Record<string, unknown>) {
      const element = await createElement(symbol, `${symbol} element`);
      const created = await request(server())
        .post(`${base}/grades/${grade.id}/element-limits`)
        .send({ chemicalElementId: element.id, ...body })
        .expect(201);
      return created.body.data;
    }

    // 1. Clearing only maximum keeps minimum and target when the result is valid.
    const maxCleared = await configureLimit('C', {
      minimumPercentage: 2,
      maximumPercentage: 3,
      targetPercentage: 2.5,
    });
    const clearedMaximum = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/${maxCleared.id}`)
      .send({ maximumPercentage: null })
      .expect(200);
    expect(clearedMaximum.body.data).toMatchObject({
      minimumPercentage: 2,
      maximumPercentage: null,
      targetPercentage: 2.5,
    });

    // 2. Clearing only target keeps minimum and maximum.
    const targetCleared = await configureLimit('SI', {
      minimumPercentage: 2,
      maximumPercentage: 3,
      targetPercentage: 2.5,
    });
    const clearedTarget = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/${targetCleared.id}`)
      .send({ targetPercentage: null })
      .expect(200);
    expect(clearedTarget.body.data).toMatchObject({
      minimumPercentage: 2,
      maximumPercentage: 3,
      targetPercentage: null,
    });

    // 3. A limit is only addressable through its own grade.
    const ownLimit = await configureLimit('MN', {
      minimumPercentage: 2,
      maximumPercentage: 3,
      targetPercentage: 2.5,
    });
    const wrongGrade = await request(server())
      .patch(`${base}/grades/${otherGrade.id}/element-limits/${ownLimit.id}`)
      .send({ minimumPercentage: 1 })
      .expect(404);
    expect(wrongGrade.body.error.code).toBe('GRADE_ELEMENT_LIMIT_NOT_FOUND');

    const stillOwned = await request(server())
      .get(`${base}/grades/${grade.id}/element-limits/${ownLimit.id}`)
      .expect(200);
    expect(stillOwned.body.data.minimumPercentage).toBe(2);

    // 4. A nonexistent limit id is a 404 under the right grade as well.
    const missing = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/00000000-0000-4000-8000-000000000000`)
      .send({ minimumPercentage: 1 })
      .expect(404);
    expect(missing.body.error.code).toBe('GRADE_ELEMENT_LIMIT_NOT_FOUND');

    // 5. Updating only minimum keeps the stored maximum and target.
    const minOnly = await configureLimit('P', {
      minimumPercentage: 2,
      maximumPercentage: 5,
      targetPercentage: 3,
    });
    const updatedMinimum = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/${minOnly.id}`)
      .send({ minimumPercentage: 1 })
      .expect(200);
    expect(updatedMinimum.body.data).toMatchObject({
      minimumPercentage: 1,
      maximumPercentage: 5,
      targetPercentage: 3,
    });

    // 6. An explicit null is applied first, then the merged row is validated.
    const merged = await configureLimit('S', {
      minimumPercentage: 2,
      maximumPercentage: 5,
      targetPercentage: 4,
    });
    const relaxed = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/${merged.id}`)
      .send({ maximumPercentage: null, targetPercentage: 6 })
      .expect(200);
    expect(relaxed.body.data).toMatchObject({
      minimumPercentage: 2,
      maximumPercentage: null,
      targetPercentage: 6,
    });

    // Target 6 (from the cleared row) is now below a minimum of 7: rejected.
    const invalidMerge = await request(server())
      .patch(`${base}/grades/${grade.id}/element-limits/${merged.id}`)
      .send({ minimumPercentage: 7 })
      .expect(400);
    expect(invalidMerge.body.error.code).toBe('INVALID_COMPOSITION_LIMIT');

    // The rejected PATCH left the stored row untouched.
    const unchanged = await request(server())
      .get(`${base}/grades/${grade.id}/element-limits/${merged.id}`)
      .expect(200);
    expect(unchanged.body.data).toMatchObject({
      minimumPercentage: 2,
      maximumPercentage: null,
      targetPercentage: 6,
    });
  });

  it('enforces the Stage 3 database constraints directly', async () => {
    const grade = await createGrade();
    const element = await createElement();

    // Unique grade code.
    await expect(
      dataSource.query(`INSERT INTO "grades" ("name", "code") VALUES ('Duplicate', 'GG25')`),
    ).rejects.toThrow();

    // Composition limits: min <= max and at least one configured value.
    await expect(
      dataSource.query(
        `INSERT INTO "grade_element_limits" ("grade_id", "chemical_element_id", "minimum_percentage", "maximum_percentage")
         VALUES ($1, $2, 5, 4)`,
        [grade.id, element.id],
      ),
    ).rejects.toThrow();
    await expect(
      dataSource.query(
        `INSERT INTO "grade_element_limits" ("grade_id", "chemical_element_id") VALUES ($1, $2)`,
        [grade.id, element.id],
      ),
    ).rejects.toThrow();

    // Foreign keys are restrictive: an unknown grade cannot be referenced.
    await expect(
      dataSource.query(
        `INSERT INTO "grade_element_limits" ("grade_id", "chemical_element_id", "minimum_percentage")
         VALUES ('00000000-0000-4000-8000-000000000000', $1, 1)`,
        [element.id],
      ),
    ).rejects.toThrow();

    // Furnace capacity must be positive.
    await expect(
      dataSource.query(
        `INSERT INTO "furnaces" ("name", "code", "nominal_capacity_kg") VALUES ('Zero', 'FUR-ZERO', 0)`,
      ),
    ).rejects.toThrow();

    // A parameter value is required at the database level.
    await expect(
      dataSource.query(`INSERT INTO "calculation_parameters" ("code", "name") VALUES ('X', 'X')`),
    ).rejects.toThrow();

    // F-02 regression: the database now rejects a lower-case parameter code.
    await expect(
      dataSource.query(
        `INSERT INTO "calculation_parameters" ("code", "name", "numeric_value") VALUES ('lower_code', 'Lower', 1)`,
      ),
    ).rejects.toThrow();
    await expect(
      dataSource.query(
        `INSERT INTO "calculation_parameters" ("code", "name", "numeric_value") VALUES ('UPPER_CODE', 'Upper', 1)`,
      ),
    ).resolves.toBeDefined();

    // Scoped uniqueness: duplicate global code rejected, same code per grade allowed.
    await createParameter();
    await expect(
      dataSource.query(
        `INSERT INTO "calculation_parameters" ("code", "name", "numeric_value") VALUES ('MELT_LOSS_FACTOR', 'Dup', 1)`,
      ),
    ).rejects.toThrow();
    await expect(
      dataSource.query(
        `INSERT INTO "calculation_parameters" ("code", "name", "numeric_value", "grade_id") VALUES ('MELT_LOSS_FACTOR', 'Scoped', 1, $1)`,
        [grade.id],
      ),
    ).resolves.toBeDefined();
  });

  it('documents all Stage 3 endpoints in Swagger', async () => {
    const document = await request(server()).get(`${base}/docs-json`).expect(200);
    const paths = document.body.paths as Record<string, Record<string, unknown>>;

    for (const path of [
      '/api/grades',
      '/api/grades/{id}',
      '/api/grades/{gradeId}/element-limits',
      '/api/grades/{gradeId}/element-limits/{id}',
      '/api/chemical-elements',
      '/api/chemical-elements/{id}',
      '/api/furnaces',
      '/api/furnaces/{id}',
      '/api/calculation-parameters',
      '/api/calculation-parameters/{id}',
    ]) {
      expect(paths[path]).toBeDefined();
    }

    expect(Object.keys(paths['/api/grades']).sort()).toEqual(['get', 'post']);
    expect(Object.keys(paths['/api/grades/{id}']).sort()).toEqual(['delete', 'get', 'patch']);

    // Success responses reference concrete envelope schemas.
    const schemaRef = (path: string, method: string, status: string): string => {
      const operation = paths[path][method] as {
        responses: Record<string, { content: Record<string, { schema: { $ref: string } }> }>;
      };
      return operation.responses[status].content['application/json'].schema.$ref.split('/').pop()!;
    };

    expect(schemaRef('/api/grades', 'get', '200')).toBe('GradeListEnvelopeDto');
    expect(schemaRef('/api/grades', 'post', '201')).toBe('GradeEnvelopeDto');
    expect(schemaRef('/api/grades/{id}', 'get', '200')).toBe('GradeEnvelopeDto');
    expect(schemaRef('/api/grades/{gradeId}/element-limits', 'get', '200')).toBe(
      'GradeElementLimitListEnvelopeDto',
    );
    expect(schemaRef('/api/chemical-elements', 'get', '200')).toBe(
      'ChemicalElementListEnvelopeDto',
    );
    expect(schemaRef('/api/furnaces', 'get', '200')).toBe('FurnaceListEnvelopeDto');
    expect(schemaRef('/api/calculation-parameters', 'get', '200')).toBe(
      'CalculationParameterListEnvelopeDto',
    );

    // Every Stage 3 operation documents the validation error, and the
    // conflict/not-found cases where they exist.
    const documentedStatuses = (path: string, method: string): string[] => {
      const operation = paths[path][method] as { responses: Record<string, unknown> };
      return Object.keys(operation.responses);
    };
    for (const path of [
      '/api/grades',
      '/api/grades/{id}',
      '/api/grades/{gradeId}/element-limits',
      '/api/grades/{gradeId}/element-limits/{id}',
      '/api/chemical-elements',
      '/api/chemical-elements/{id}',
      '/api/furnaces',
      '/api/furnaces/{id}',
      '/api/calculation-parameters',
      '/api/calculation-parameters/{id}',
    ]) {
      for (const method of Object.keys(paths[path])) {
        expect(documentedStatuses(path, method)).toContain('400');
      }
    }
    expect(documentedStatuses('/api/grades', 'post')).toContain('409');
    expect(documentedStatuses('/api/grades/{id}', 'get')).toContain('404');
    expect(documentedStatuses('/api/grades/{gradeId}/element-limits', 'post')).toContain('409');

    // The shared envelope, page meta and error schemas are published.
    const schemas = document.body.components.schemas as Record<string, unknown>;
    for (const name of [
      'GradeListResponseDto',
      'PageMetaDto',
      'ApiErrorResponseDto',
      'GradeElementLimitResponseDto',
    ]) {
      expect(schemas[name]).toBeDefined();
    }
  });

  /**
   * Stage 3.4: the published contract must be self-consistent and must describe
   * the payloads the API actually returns. These assertions fail when a `$ref`
   * points at an unregistered schema or a documented response shape drifts from
   * the live response.
   */
  it('publishes a resolvable OpenAPI contract that matches the live payloads', async () => {
    type SchemaObject = {
      $ref?: string;
      type?: string;
      items?: SchemaObject;
      properties?: Record<string, SchemaObject>;
      allOf?: SchemaObject[];
    };
    type SchemaMap = Record<string, SchemaObject>;

    const document = await request(server()).get(`${base}/docs-json`).expect(200);
    const schemas = document.body.components.schemas as SchemaMap;

    const collectRefs = (node: unknown, refs: string[] = []): string[] => {
      if (Array.isArray(node)) {
        for (const item of node) collectRefs(item, refs);
      } else if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          if (key === '$ref' && typeof value === 'string') refs.push(value);
          else collectRefs(value, refs);
        }
      }
      return refs;
    };

    const resolve = (schema: SchemaObject | undefined): SchemaObject => {
      let current = schema;
      const seen = new Set<string>();
      while (current?.$ref) {
        const name = current.$ref.split('/').pop()!;
        expect({ ref: current.$ref, cycle: seen.has(name) }).toEqual({ ref: current.$ref, cycle: false });
        seen.add(name);
        current = schemas[name];
      }
      return current ?? {};
    };

    /** Documented property names, flattened through `$ref` and `allOf` inheritance. */
    const documentedKeys = (schema: SchemaObject | undefined): string[] => {
      const resolved = resolve(schema);
      const keys = Object.keys(resolved.properties ?? {});
      for (const part of resolved.allOf ?? []) keys.push(...documentedKeys(part));
      return keys.sort();
    };

    /** Actual property names, sorted, for direct comparison with the contract. */
    const liveKeys = (value: unknown): string[] => Object.keys(value as object).sort();

    /** Documented JSON type of a property, resolving `$ref` and `allOf` inheritance. */
    const documentedType = (schema: SchemaObject | undefined): string | undefined => {
      const resolved = resolve(schema);
      if (resolved.type) return resolved.type;
      if (resolved.properties || resolved.allOf) return 'object';
      return undefined;
    };

    const matchesDocumented = (value: unknown, schema: SchemaObject | undefined): boolean => {
      const documented = documentedType(schema);
      if (Array.isArray(value)) return documented === 'array';
      if (value === null) return true;
      if (typeof value === 'object') return documented === 'object';
      if (typeof value === 'string') return documented === 'string';
      if (typeof value === 'number') return documented === 'number' || documented === 'integer';
      if (typeof value === 'boolean') return documented === 'boolean';
      return false;
    };

    /** Every live property type must agree with its documented schema type. */
    const expectDocumentedTypes = (
      label: string,
      value: Record<string, unknown>,
      schema: SchemaObject | undefined,
    ): void => {
      const resolved = resolve(schema);
      const properties: Record<string, SchemaObject> = { ...(resolved.properties ?? {}) };
      for (const part of resolved.allOf ?? []) {
        Object.assign(properties, resolve(part).properties ?? {});
      }
      for (const [key, live] of Object.entries(value)) {
        expect({
          label,
          key,
          documented: documentedType(properties[key]),
          arrayPayload: Array.isArray(live),
        }).toEqual({
          label,
          key,
          documented: documentedType(properties[key]),
          arrayPayload: documentedType(properties[key]) === 'array',
        });
      }
    };

    // 1. Every schema reference in the document resolves to a published schema.
    const refs = collectRefs(document.body);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      const name = ref.replace('#/components/schemas/', '');
      expect({ ref, registered: Object.prototype.hasOwnProperty.call(schemas, name) }).toEqual({
        ref,
        registered: true,
      });
    }

    // 2. The error detail schema referenced by the error contract is registered
    //    and the reference is a real schema reference (NEW-01 regression guard).
    expect(schemas.ApiErrorDetailDto).toBeDefined();
    const errorEnvelope = resolve(schemas.ApiErrorResponseDto);
    expect(errorEnvelope.properties?.error?.$ref).toBe('#/components/schemas/ApiErrorBodyDto');
    expect(documentedKeys(schemas.ApiErrorDetailDto)).toEqual(['field', 'message']);
    const errorBody = resolve(errorEnvelope.properties?.error);
    expect(errorBody.properties?.details?.type).toBe('array');
    expect(resolve(errorBody.properties?.details).items?.$ref).toBe(
      '#/components/schemas/ApiErrorDetailDto',
    );

    // 3. The element-limit list contract documents an array under `data`, not `{ items }`.
    const elementLimitListEnvelope = resolve(schemas.GradeElementLimitListEnvelopeDto);
    expect(documentedKeys(elementLimitListEnvelope)).toEqual(['data', 'success']);
    const elementLimitListData = resolve(elementLimitListEnvelope.properties?.data);
    expect(elementLimitListData.type).toBe('array');
    expect(elementLimitListData.items?.$ref).toBe(
      '#/components/schemas/GradeElementLimitResponseDto',
    );

    // 4/5. Live payloads match the documented single-resource and list structures.
    const grade = await createGrade();
    const carbon = await createElement('C', 'Carbon');
    await request(server())
      .post(`${base}/grades/${grade.id}/element-limits`)
      .send({ chemicalElementId: carbon.id, minimumPercentage: 3.1, maximumPercentage: 3.5 })
      .expect(201);

    const detail = await request(server()).get(`${base}/grades/${grade.id}`).expect(200);
    expect(liveKeys(detail.body)).toEqual(documentedKeys(schemas.GradeEnvelopeDto));
    expect(liveKeys(detail.body.data)).toEqual(documentedKeys(schemas.GradeResponseDto));
    expect(liveKeys(detail.body.data.compositionLimits[0])).toEqual(
      documentedKeys(schemas.GradeElementLimitResponseDto),
    );
    expect(liveKeys(detail.body.data.compositionLimits[0].element)).toEqual(
      documentedKeys(schemas.GradeElementRefDto),
    );
    expectDocumentedTypes('grade', detail.body, schemas.GradeEnvelopeDto);
    expectDocumentedTypes('grade data', detail.body.data, schemas.GradeResponseDto);
    expectDocumentedTypes(
      'grade composition limit',
      detail.body.data.compositionLimits[0],
      schemas.GradeElementLimitResponseDto,
    );

    const list = await request(server()).get(`${base}/grades`).expect(200);
    expect(liveKeys(list.body)).toEqual(documentedKeys(schemas.GradeEnvelopeDto));
    expect(liveKeys(list.body.data)).toEqual(documentedKeys(schemas.GradeListEnvelopeDto.properties?.data));
    expect(liveKeys(list.body.data.items[0])).toEqual(
      documentedKeys(schemas.GradeSummaryResponseDto),
    );
    expect(liveKeys(list.body.data.meta)).toEqual(documentedKeys(schemas.PageMetaDto));
    expectDocumentedTypes(
      'grade list data',
      list.body.data,
      schemas.GradeListEnvelopeDto.properties?.data,
    );
    expectDocumentedTypes('grade list item', list.body.data.items[0], schemas.GradeSummaryResponseDto);

    const limits = await request(server())
      .get(`${base}/grades/${grade.id}/element-limits`)
      .expect(200);
    expect(Array.isArray(limits.body.data)).toBe(true);
    expect(limits.body.data).toHaveLength(1);
    expect(liveKeys(limits.body)).toEqual(documentedKeys(schemas.GradeElementLimitListEnvelopeDto));
    expect(liveKeys(limits.body.data[0])).toEqual(
      documentedKeys(schemas.GradeElementLimitResponseDto),
    );
    expectDocumentedTypes(
      'element-limit list',
      limits.body,
      schemas.GradeElementLimitListEnvelopeDto,
    );
    expectDocumentedTypes(
      'element-limit item',
      limits.body.data[0],
      schemas.GradeElementLimitResponseDto,
    );

    // The error payload matches its documented envelope; `details` is optional.
    const invalid = await request(server()).get(`${base}/grades/not-a-uuid`).expect(400);
    expect(liveKeys(invalid.body)).toEqual(documentedKeys(schemas.ApiErrorResponseDto));
    for (const key of liveKeys(invalid.body.error)) {
      expect(documentedKeys(schemas.ApiErrorBodyDto)).toContain(key);
    }
    expect(documentedKeys(schemas.ApiErrorBodyDto)).toContain('details');
  });
});
