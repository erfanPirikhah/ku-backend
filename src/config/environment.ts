/**
 * Validates and normalises the environment once, at bootstrap and for the TypeORM CLI.
 * Required values fail fast so the API never starts with a half-configured database.
 */
const REQUIRED_VARIABLES = [
  'DATABASE_HOST',
  'DATABASE_PORT',
  'DATABASE_USER',
  'DATABASE_PASSWORD',
  'DATABASE_NAME',
] as const;

function toInteger(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    throw new Error(`Environment variable ${name} must be an integer, received "${String(value)}"`);
  }
  return parsed;
}

function isUnset(value: unknown): boolean {
  return value === undefined || value === null || String(value).trim() === '';
}

function optionalInteger(value: unknown, fallback: number, name: string): number {
  if (isUnset(value)) return fallback;
  return toInteger(value, name);
}

function toBoolean(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null || value === '') return fallback;
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  throw new Error(`Environment variable expected a boolean, received "${String(value)}"`);
}

export function validateEnvironment(raw: Record<string, unknown>): Record<string, unknown> {
  const missing = REQUIRED_VARIABLES.filter(
    (key) => raw[key] === undefined || String(raw[key]).trim() === '',
  );
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  const port = optionalInteger(raw.PORT, 3000, 'PORT');
  const databasePort = toInteger(raw.DATABASE_PORT, 'DATABASE_PORT');
  // PORT=0 is valid for Node: the OS assigns a free port.
  if (port < 0 || port > 65535) throw new Error('PORT must be between 0 and 65535');
  if (databasePort < 1 || databasePort > 65535) {
    throw new Error('DATABASE_PORT must be between 1 and 65535');
  }

  const prefix = (isUnset(raw.API_PREFIX) ? 'api' : String(raw.API_PREFIX)).trim();
  const normalisedPrefix = prefix.replace(/^\/+|\/+$/g, '');
  if (normalisedPrefix === '') throw new Error('API_PREFIX must not be empty');

  return {
    ...raw,
    NODE_ENV: isUnset(raw.NODE_ENV) ? 'development' : String(raw.NODE_ENV),
    PORT: port,
    API_PREFIX: normalisedPrefix,
    CORS_ORIGIN: isUnset(raw.CORS_ORIGIN) ? '*' : String(raw.CORS_ORIGIN),
    DATABASE_PORT: databasePort,
    DATABASE_SSL: toBoolean(raw.DATABASE_SSL, false),
    DATABASE_LOGGING: toBoolean(raw.DATABASE_LOGGING, false),
  };
}
