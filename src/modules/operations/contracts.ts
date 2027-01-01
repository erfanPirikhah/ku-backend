import { z } from 'zod';
import Decimal from 'decimal.js';
const safe = (v: string) => /^\d{1,11}(\.\d{1,10})?$/.test(v);
export const D = Decimal.clone({ precision: 60 });
export const id = z.uuid(),
  str = z
    .string()
    .trim()
    .min(1)
    .max(500)
    .regex(/^[^\u0000]+$/),
  date = z.iso.datetime({ offset: true }),
  kg = z.string().regex(/^\d{1,11}(\.\d{1,3})?$/),
  positive = kg.refine((v) => safe(v) && new D(v).gt(0)),
  symbol = z.string().regex(/^[A-Z]{1,3}$/);
const pct = z
  .string()
  .regex(/^\d{1,3}(\.\d{1,10})?$/)
  .refine((v) => safe(v) && new D(v).lte(100));
const fraction = pct.refine((v) => safe(v) && new D(v).lte(1));
export const limit = z
  .strictObject({ min: pct.optional(), max: pct.optional(), target: pct.optional() })
  .refine(
    ({ min, max, target }) =>
      !!(min || max || target) &&
      [min, max, target].every((v) => v === undefined || safe(v)) &&
      new D(min ?? 0).lte(max ?? 100) &&
      new D(target ?? min ?? 0).gte(min ?? 0) &&
      new D(target ?? min ?? 0).lte(max ?? 100),
  );
export const values = z.record(symbol, pct).refine(
  (x) =>
    Object.keys(x).length > 0 &&
    Object.values(x).every(safe) &&
    Object.values(x)
      .reduce((a, b) => a.plus(b), new D(0))
      .lte(100),
);
const approved = { source: str, effective: date, notes: str.optional() };
const line = z.strictObject({
  materialId: id,
  kg: positive,
  increments: z.strictObject({ step: positive, ceiling: positive }).optional(),
  recovery: z.record(symbol, fraction),
  provenance: z
    .record(
      z.union([symbol, z.literal('loss')]),
      z.strictObject({
        source: str,
        status: z.enum(['ASSUMED', 'INITIAL_DATA', 'MEASURED', 'CALIBRATED', 'APPROVED']),
        version: str,
      }),
    )
    .optional(),
  loss: fraction,
});
export const recipe = z
  .array(line)
  .min(1)
  .max(50)
  .refine((x) => new Set(x.map((l) => l.materialId)).size === x.length);
export const definitions = {
  standard: z.strictObject({
    ...approved,
    gradeId: id,
    name: str,
    code: str,
    edition: str,
    active: z.boolean(),
  }),
  target: z.strictObject({
    ...approved,
    productId: id,
    limits: z.record(symbol, limit).refine((x) => Object.keys(x).length > 0),
  }),
  equipment: z.strictObject({
    ...approved,
    furnaceId: id,
    operational: z.boolean(),
    requireOrder: z.boolean().optional(),
    scale: id.nullable(),
    spectrometer: id.optional(),
    manufacturer: str.optional(),
    model: str.optional(),
    type: str.optional(),
    power: str.optional(),
    specs: z.record(str, str).optional(),
  }),
  policy: z.strictObject({
    ...approved,
    materialId: id,
    allowed: z.boolean(),
    variable: z.boolean(),
    min: kg.optional(),
    max: positive.optional(),
    daily: positive.optional(),
    perMelt: positive.optional(),
    furnaces: z.array(id).optional(),
    products: z.array(id).optional(),
    warning: str.optional(),
    composition: z.record(symbol, limit).optional(),
  }),
  qc: z.strictObject({
    ...approved,
    batchId: id,
    sample: str,
    certificate: str,
    approved: z.boolean(),
    conditionalMax: positive.optional(),
    documents: z.array(str).optional(),
  }),
  model: z.strictObject({
    ...approved,
    productId: id,
    furnaceId: id,
    status: z.enum(['ASSUMED', 'INITIAL_DATA', 'MEASURED', 'CALIBRATED', 'APPROVED', 'INACTIVE']),
    algorithm: z.literal('NET_MASS_AND_ABSOLUTE_ELEMENT_RECOVERY'),
    chargePool: recipe.optional(),
    correctionPool: recipe.optional(),
    approvalRoles: z.array(str).min(1).max(10).optional(),
    notificationRoles: z.array(str).min(2).optional(),
    charge: z.array(recipe).max(100),
    correction: z.array(recipe).max(100),
    rules: z.array(str),
    deviation: z.enum(['BLOCKING', 'INFORMATIONAL']),
  }),
  rule: z.strictObject({
    ...approved,
    productId: id,
    code: str,
    name: str,
    type: str,
    parameters: z.record(str, str),
    active: z.boolean(),
  }),
};
export const sample = z.strictObject({
  sample: str,
  stage: str,
  sampled: date,
  measured: date,
  definitive: z.boolean(),
  notes: str.optional(),
});
export const input = {
  role: z.strictObject({ name: str, permissions: z.array(z.string().regex(/^[a-z]+\.[a-z]+$/)) }),
  user: z.strictObject({
    username: str,
    displayName: str,
    role: str,
    active: z.boolean(),
    additionalRoles: z.array(str).max(32).optional(),
    expiresAt: date.optional(),
  }),
  product: z.strictObject({
    gradeId: id,
    name: str,
    code: str,
    description: str.optional(),
    notes: str.optional(),
  }),
  device: z.strictObject({
    furnaceId: id,
    kind: z.enum(['SCALE', 'SPECTROMETER']),
    name: str,
    serial: str,
    model: str,
    manufacturer: str,
    protocol: str,
    station: str.optional(),
    notes: str.optional(),
  }),
  trip: z.strictObject({
    furnaceId: id,
    code: str,
    capacity: positive,
    ramming: date.optional(),
    state: str,
    notes: str.optional(),
  }),
  close: z.strictObject({ tripId: id }),
  melt: z.strictObject({
    tripId: id,
    productId: id,
    expected: positive,
    shift: str,
    order: str.optional(),
    notes: str.optional(),
  }),
  transition: z.strictObject({
    status: z.enum(['READY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'ARCHIVED']),
    reason: str,
  }),
  calculation: z.strictObject({
    kind: z.enum(['CHARGE', 'CORRECTION']),
    analysisId: id.optional(),
  }),
  analysis: sample.extend({ values, deviceId: id }),
  confirm: sample.extend({ previewId: id }),
  weight: z.strictObject({
    reading: str,
    kg: positive,
    measured: date,
    deviceId: id.optional(),
    kind: z.enum(['ACTUAL', 'ESTIMATED', 'FINAL']),
  }),
  decision: z.strictObject({
    instructionId: id,
    action: z.enum(['APPROVE', 'REJECT', 'CANCEL', 'ISSUE']),
    reason: str,
  }),
  execute: z.strictObject({ instructionId: id, actual: z.record(id, positive), reason: str }),
  override: z.strictObject({
    instructionId: id,
    reason: str,
    document: str,
    alternative: z.number().int().nonnegative().max(999),
  }),
  batchSample: sample.extend({
    batchId: id,
    certificate: str,
    values: values.refine((v) => Object.values(v).every((x) => /^\d+(\.\d{1,4})?$/.test(x))),
  }),
  inspection: z.strictObject({ tripId: id, capacity: positive, wear: str, reason: str }),
  amend: z.strictObject({ productId: id, name: str, active: z.boolean(), notes: str.optional() }),
  rebase: z.strictObject({ reason: str }),
  resolve: z.strictObject({ alertId: id, reason: str }),
  acknowledge: z.strictObject({ notificationId: id }),
  ...definitions,
};
export type Body<K extends keyof typeof input> = z.infer<(typeof input)[K]>;
export type Limits = Body<'target'>['limits'];
export type Plan = z.infer<typeof recipe>;
