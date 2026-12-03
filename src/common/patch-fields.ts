import { BadRequestException } from '@nestjs/common';

/**
 * PATCH treats an omitted field as "leave unchanged", but an explicit `null` must not
 * reach a column that cannot store it. `@IsOptional()` (added by `PartialType`) skips
 * validation for both `undefined` and `null`, so services reject null here with a 400
 * instead of letting the database raise a NOT NULL violation and return a 500.
 *
 * Fields that are legitimately nullable must not be listed.
 */
export function rejectNullFields(dto: object, fields: readonly string[]): void {
  const record = dto as Record<string, unknown>;
  const invalid = fields.filter((field) => record[field] === null);
  if (invalid.length === 0) return;

  throw new BadRequestException({
    statusCode: 400,
    code: 'BAD_REQUEST',
    message:
      invalid.length === 1
        ? `${invalid[0]} cannot be null`
        : `${invalid.join(', ')} cannot be null`,
  });
}
