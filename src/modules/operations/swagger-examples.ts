import { z } from 'zod';
import { Body, input } from './contracts';

// Documentation fixtures only. These values are never used as production defaults.
const uuid = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const gradeId = uuid(1),
  furnaceId = uuid(2),
  productId = uuid(3),
  materialId = uuid(4),
  deviceId = uuid(5),
  batchId = uuid(6),
  tripId = uuid(7),
  instructionId = uuid(8);
const revision = { source: 'Quality review QR-024', effective: '2026-01-01T08:00:00Z' };
const sample = {
  sample: 'LAB-042',
  stage: 'After initial charge',
  sampled: '2026-01-12T09:00:00Z',
  measured: '2026-01-12T09:03:00Z',
  definitive: true,
};
const product = { name: 'Pump housing', active: true };
export const examples: { [K in keyof typeof input]: Body<K> } = {
  inspection: {
    tripId,
    capacity: '2200',
    wear: 'Minor lining wear near the slag line',
    reason: 'Update effective capacity after the weekly lining inspection',
  },
  role: { name: 'REPORT_READER', permissions: ['report.read'] },
  user: { username: 'alex.smith', displayName: 'Alex Smith', role: 'REPORT_READER', active: true },
  product: { gradeId, name: product.name, code: 'PUMP-01', description: 'Pump housing for line A' },
  amend: { productId, ...product, notes: 'Updated product name after drawing revision' },
  device: {
    furnaceId,
    kind: 'SCALE',
    name: 'Furnace A scale',
    serial: 'SCALE-001',
    model: 'Demo scale',
    manufacturer: 'Example Instruments',
    protocol: 'HTTP',
    station: 'Line A',
  },
  trip: {
    furnaceId,
    code: 'TRIP-001',
    capacity: '2200',
    state: 'New lining inspected before startup',
  },
  close: { tripId },
  melt: { tripId, productId, expected: '1800', shift: 'Morning', order: 'PO-001' },
  transition: { status: 'READY', reason: 'Charge instruction issued and materials reserved' },
  calculation: { kind: 'CHARGE' },
  analysis: { ...sample, deviceId: uuid(9), values: { X: '1.25' } },
  confirm: { ...sample, previewId: uuid(10) },
  weight: { reading: 'W-042', kg: '1800', measured: sample.measured, kind: 'ACTUAL' },
  decision: {
    instructionId,
    action: 'APPROVE',
    reason: 'Verified batch availability and reviewed the charge plan',
  },
  execute: {
    instructionId,
    actual: { [batchId]: '1800' },
    reason: 'Recorded the weight shown on the scale',
  },
  override: {
    instructionId,
    reason: 'Use the approved alternative batch',
    document: 'Production order PO-001',
    alternative: 1,
  },
  batchSample: {
    ...sample,
    stage: 'Incoming material inspection',
    batchId,
    certificate: 'CERT-042',
    values: { X: '1.25' },
  },
  rebase: { reason: 'Apply the revised product specification before taking another sample' },
  resolve: { alertId: uuid(11), reason: 'The laboratory supplied the missing batch certificate' },
  acknowledge: { notificationId: uuid(12) },
  standard: {
    ...revision,
    gradeId,
    name: 'Internal casting specification',
    code: 'SPEC-001',
    edition: 'Revision A',
    active: true,
  },
  target: { ...revision, productId, limits: { X: { min: '1', target: '1.25', max: '2' } } },
  policy: {
    ...revision,
    materialId,
    allowed: true,
    variable: true,
    warning: 'Check the batch certificate before use',
  },
  equipment: {
    ...revision,
    furnaceId,
    operational: true,
    scale: deviceId,
    spectrometer: uuid(9),
    specs: { location: 'Line A' },
  },
  qc: { ...revision, batchId, sample: sample.sample, certificate: 'CERT-042', approved: true },
  model: {
    ...revision,
    productId,
    furnaceId,
    status: 'INITIAL_DATA',
    algorithm: 'NET_MASS_AND_ABSOLUTE_ELEMENT_RECOVERY',
    charge: [[{ materialId, kg: '1800', loss: '0', recovery: { X: '1' } }]],
    correction: [],
    rules: [],
    deviation: 'BLOCKING',
  },
  rule: {
    ...revision,
    productId,
    code: 'CHECK-X',
    name: 'Example element limit',
    type: 'LINEAR',
    parameters: { X: '1', max: '2' },
    active: false,
  },
};

const descriptions: Record<string, string> = {
  tripId: 'ID of the open furnace trip returned by POST /api/operations/trips.',
  capacity:
    'Effective capacity in kilograms. Send a positive decimal string with up to three decimal places.',
  wear: 'Describe the observed condition and location of refractory lining wear.',
  reason: 'Explain why this action is being recorded in the audit history.',
  instructionId: 'ID of the INSTRUCTION event, not the calculation ID.',
  analysisId: 'For CORRECTION, provide the latest definitive analysis ID.',
  actual: 'Map each reserved batch ID to the actual weight consumed in kilograms.',
  values: 'Map active element symbols to measured percentage strings. X is a placeholder.',
  limits: 'Replace X and the illustrative percentages with approved product limits.',
  scale: 'Use the scale device ID, or null for manual weighing.',
  charge:
    'Illustrative input only. Replace the sample material, losses and recovery fractions with approved plant data.',
};
export function requestSchema(key: keyof typeof input) {
  const schema = z.toJSONSchema(input[key], { target: 'openapi-3.0', unrepresentable: 'any' });
  const example = examples[key];
  for (const [name, field] of Object.entries(schema.properties ?? {})) {
    if (typeof field !== 'object' || !field) continue;
    if (descriptions[name]) Object.assign(field, { description: descriptions[name] });
    if (Object.hasOwn(example, name)) Object.assign(field, { example: Reflect.get(example, name) });
  }
  return { ...schema, example };
}
