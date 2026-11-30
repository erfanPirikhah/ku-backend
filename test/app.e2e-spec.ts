import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp, setupSwagger } from '../src/app.setup';

/**
 * Requires a reachable PostgreSQL instance, for example:
 *   docker compose up -d db
 *   npm run test:e2e
 * The health check only runs `SELECT 1`, so these infrastructure tests do not
 * depend on the domain schema being migrated.
 */
describe('Kureban API infrastructure (e2e)', () => {
  let app: INestApplication;
  const prefix = '/api';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    const appPrefix = configureApp(app, app.get(ConfigService));
    setupSwagger(app, appPrefix);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('reports application and live database status', async () => {
    const response = await request(app.getHttpServer()).get(`${prefix}/health`).expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({ status: 'ok', database: 'up' });
    expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
  });

  it('serves the OpenAPI document and Swagger UI', async () => {
    const document = await request(app.getHttpServer()).get(`${prefix}/docs-json`).expect(200);
    expect(document.body.info.title).toBe('Kureban API');
    expect(document.body.paths[`${prefix}/health`]).toBeDefined();

    await request(app.getHttpServer()).get(`${prefix}/docs`).expect(200);
  });

  it('returns the standard error envelope for unknown routes', async () => {
    const response = await request(app.getHttpServer()).get(`${prefix}/unknown`).expect(404);

    expect(response.body).toMatchObject({
      success: false,
      error: { statusCode: 404, code: 'NOT_FOUND' },
      path: `${prefix}/unknown`,
    });
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
  });
});
