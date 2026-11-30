import { DataSourceOptions } from 'typeorm';

export interface DatabaseConnectionOptions {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  ssl: boolean;
  logging: boolean;
}

/**
 * Builds the TypeORM options from environment values.
 *
 * `synchronize` is always false: the production configuration must never alter the
 * schema implicitly. The first migration will be added together with the first
 * domain entity in Stage 2.
 */
export function buildDataSourceOptions(options: DatabaseConnectionOptions): DataSourceOptions {
  return {
    type: 'postgres',
    host: options.host,
    port: options.port,
    username: options.username,
    password: options.password,
    database: options.database,
    ssl: options.ssl ? { rejectUnauthorized: false } : false,
    logging: options.logging ? ['query', 'error'] : ['error'],
    synchronize: false,
  };
}
