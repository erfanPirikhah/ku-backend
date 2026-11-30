import 'dotenv/config';
import { DataSource } from 'typeorm';
import { validateEnvironment } from '../config/environment';
import { buildDataSourceOptions } from './database-options';

const env = validateEnvironment(process.env as Record<string, unknown>);

/**
 * Data source used by the TypeORM CLI (`npm run migration:run` / `migration:revert`).
 * The application itself builds its connection through `AppModule`.
 */
/** Single export: the TypeORM CLI refuses files with more than one exported DataSource. */
export const AppDataSource = new DataSource({
  ...buildDataSourceOptions({
    host: String(env.DATABASE_HOST),
    port: Number(env.DATABASE_PORT),
    username: String(env.DATABASE_USER),
    password: String(env.DATABASE_PASSWORD),
    database: String(env.DATABASE_NAME),
    ssl: env.DATABASE_SSL === true,
    logging: env.DATABASE_LOGGING === true,
  }),
  entities: [__dirname + '/../modules/**/entities/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
});
