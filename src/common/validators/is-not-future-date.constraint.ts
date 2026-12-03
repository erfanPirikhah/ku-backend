import { ValidationArguments, ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';

/**
 * Transaction timestamps may be backdated but not future-dated: a future movement
 * would distort history ordering and reporting windows.
 */
@ValidatorConstraint({ name: 'isNotFutureDate', async: false })
export class IsNotFutureDateConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (value === undefined || value === null) return true;
    if (typeof value !== 'string') return false;
    const timestamp = new Date(value).getTime();
    return !Number.isNaN(timestamp) && timestamp <= Date.now();
  }

  defaultMessage(args: ValidationArguments): string {
    return `${args.property} must not be later than the current server time`;
  }
}
