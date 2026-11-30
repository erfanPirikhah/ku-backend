interface PostgresError {
  code?: string;
  constraint?: string;
}

function asPostgresError(error: unknown): PostgresError | null {
  if (typeof error !== 'object' || error === null) return null;
  const candidate = error as PostgresError;
  return typeof candidate.code === 'string' ? candidate : null;
}

/** PostgreSQL unique_violation (23505). */
export function isUniqueViolation(error: unknown): boolean {
  return asPostgresError(error)?.code === '23505';
}

/** PostgreSQL foreign_key_violation (23503). */
export function isForeignKeyViolation(error: unknown): boolean {
  return asPostgresError(error)?.code === '23503';
}

export function violatedConstraint(error: unknown): string | undefined {
  return asPostgresError(error)?.constraint;
}
