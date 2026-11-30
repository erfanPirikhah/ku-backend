/**
 * Validity is always explicit. A record is never assumed valid: clients must send
 * VALID, INVALID or PENDING. PENDING means "not yet verified".
 */
export enum AnalysisValidity {
  VALID = 'VALID',
  INVALID = 'INVALID',
  PENDING = 'PENDING',
}
