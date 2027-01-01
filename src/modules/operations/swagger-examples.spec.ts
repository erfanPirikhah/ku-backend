import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Operations, OperationsController } from './operations.module';
import { input } from './contracts';
import { examples } from './swagger-examples';

describe('Operations Swagger examples', () => {
  it.each(Object.keys(input) as (keyof typeof input)[])(
    'validates the %s example against its request schema',
    (key) => {
      expect(input[key].parse(examples[key])).toEqual(examples[key]);
    },
  );
  it('publishes explicit English examples in the generated OpenAPI document', async () => {
    const module = await Test.createTestingModule({
      controllers: [OperationsController],
      providers: [{ provide: Operations, useValue: {} }],
    }).compile();
    const app = module.createNestApplication();
    try {
      const { paths } = SwaggerModule.createDocument(app, new DocumentBuilder().build());
      const jsonBodies = Object.values(paths)
        .map((p) => p.post?.requestBody)
        .flatMap((b) =>
          b && 'content' in b && b.content['application/json']
            ? [b.content['application/json'].schema]
            : [],
        );
      expect(jsonBodies).toHaveLength(Object.keys(input).length);
      for (const schema of jsonBodies) {
        expect(schema).toHaveProperty('example');
        expect(JSON.stringify(schema)).not.toMatch(/[\u0600-\u06ff]/);
      }
      const body = paths['/operations/trips/inspection'].post?.requestBody;
      expect(body).toMatchObject({
        content: {
          'application/json': {
            schema: {
              example: examples.inspection,
              properties: {
                wear: { example: examples.inspection.wear, description: expect.any(String) },
                reason: { example: examples.inspection.reason },
              },
            },
          },
        },
      });
    } finally {
      await app.close();
    }
  });
});
