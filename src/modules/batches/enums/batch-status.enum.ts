export enum BatchStatus {
  APPROVED = 'APPROVED',
  CONDITIONAL = 'CONDITIONAL',
  QUARANTINE = 'QUARANTINE',
  NO_VALID_INFORMATION = 'NO_VALID_INFORMATION',
}

/** Statuses whose physical stock may be consumed (OUT / negative adjustment). */
export const CONSUMABLE_BATCH_STATUSES: readonly BatchStatus[] = [BatchStatus.APPROVED];
