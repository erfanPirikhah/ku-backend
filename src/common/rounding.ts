/** Rounds to a fixed decimal scale, matching the scale of the numeric columns. */
export function roundTo(value: number, scale: number): number {
  const factor = 10 ** scale;
  const scaled = value * factor;
  // Math.round breaks ties towards +Infinity; round the absolute value so that
  // -2.0005 becomes -2.001 and 2.0005 becomes 2.001.
  const rounded = Math.sign(scaled) * Math.round(Math.abs(scaled) + Number.EPSILON);
  return rounded / factor;
}

export const roundKg = (value: number): number => roundTo(value, 3);

export const roundPercent = (value: number): number => roundTo(value, 4);
