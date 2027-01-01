import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

/**
 * Applies the global prefix, CORS, validation and the response/error contract.
 * Shared with the e2e tests so they exercise the same configuration as runtime.
 */
export function configureApp(app: INestApplication, config: ConfigService): string {
  const prefix = config.get<string>('API_PREFIX') ?? 'api';
  app.setGlobalPrefix(prefix);

  const corsOrigin = config.get<string>('CORS_ORIGIN') ?? '*';
  app.enableCors({
    origin:
      corsOrigin === '*'
        ? true
        : corsOrigin
            .split(',')
            .map((origin) => origin.trim())
            .filter((origin) => origin.length > 0),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: false },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  return prefix;
}

/**
 * Serves the OpenAPI document and Swagger UI at /<prefix>/docs.
 */
export function setupSwagger(app: INestApplication, prefix: string): void {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Kureban API')
    .setDescription(
      'GG25 cast iron melting management (MVP). Stage 2 provides raw materials, batches, ' +
        'chemical analyses and the append-only inventory ledger. Stage 3 adds grades, ' +
        'chemical elements with per-grade composition limits, furnaces and calculation ' +
        'parameters. Operations require bearer credentials and explicit approved calculation inputs.',
    )
    .setVersion('0.4.0')
    .addBearerAuth()
    .addTag('health', 'Application and database health')
    .addTag('material-categories', 'Manageable material categories (no seeded assumptions)')
    .addTag('materials', 'Raw material definitions')
    .addTag('material-batches', 'Received batches of raw materials')
    .addTag('chemical-analyses', 'Append-only chemical analysis records per batch')
    .addTag('inventory', 'Inventory ledger, balances and grouped summary')
    .addTag('grades', 'Material grades and their configured composition limits')
    .addTag('chemical-elements', 'Chemical element catalogue (no fixed element list)')
    .addTag('furnaces', 'Melting furnaces')
    .addTag('calculation-parameters', 'Configuration values for future calculation services')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  for (const [path, item] of Object.entries(document.paths)) {
    if (path === '/' + prefix + '/health') continue;
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      const operation = item[method];
      if (!operation) continue;
      operation.security = [{ bearer: [] }];
      for (const code of ['401', '403']) {
        operation.responses[code] ??= {
          description: code === '401' ? 'Bearer token required' : 'Insufficient permission',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ApiErrorResponseDto' } },
          },
        };
      }
      if (!path.includes('/operations/')) {
        const access =
          method === 'get'
            ? 'catalog.read'
            : path.endsWith('/inventory-transactions')
              ? 'inventory.manage'
              : 'catalog.manage';
        operation.description = (operation.description ?? '') + ' Required permission ' + access;
      }
    }
  }
  SwaggerModule.setup(`${prefix}/docs`, app, document);
}
