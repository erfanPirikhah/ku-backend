import { validateEnvironment } from './environment';

const required = {
  DATABASE_HOST: 'localhost',
  DATABASE_PORT: '5432',
  DATABASE_USER: 'kureban',
  DATABASE_PASSWORD: 'kureban',
  DATABASE_NAME: 'kureban',
};

describe('validateEnvironment', () => {
  it('applies defaults for optional variables', () => {
    const config = validateEnvironment({ ...required, PORT: '' });

    expect(config).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      API_PREFIX: 'api',
      CORS_ORIGIN: '*',
      DATABASE_PORT: 5432,
      DATABASE_SSL: false,
      DATABASE_LOGGING: false,
    });
  });

  it('normalises the API prefix', () => {
    expect(validateEnvironment({ ...required, API_PREFIX: '/v1/' }).API_PREFIX).toBe('v1');
  });

  it('accepts PORT=0 (system-assigned port)', () => {
    expect(validateEnvironment({ ...required, PORT: '0' }).PORT).toBe(0);
  });

  it('parses boolean database flags', () => {
    const config = validateEnvironment({
      ...required,
      DATABASE_SSL: 'true',
      DATABASE_LOGGING: 'false',
    });

    expect(config.DATABASE_SSL).toBe(true);
    expect(config.DATABASE_LOGGING).toBe(false);
  });

  it('fails fast when a required variable is missing', () => {
    const { DATABASE_NAME: _omitted, ...incomplete } = required;

    expect(() => validateEnvironment(incomplete)).toThrow(
      'Missing required environment variables: DATABASE_NAME',
    );
  });

  it('rejects an invalid database port', () => {
    expect(() => validateEnvironment({ ...required, DATABASE_PORT: 'abc' })).toThrow(
      'DATABASE_PORT must be an integer',
    );
  });

  it('rejects a non-boolean flag', () => {
    expect(() => validateEnvironment({ ...required, DATABASE_SSL: 'yes' })).toThrow(
      'expected a boolean',
    );
  });
});
