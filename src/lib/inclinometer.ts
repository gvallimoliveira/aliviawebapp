/** W3C intrinsic Z-X'-Y'' rotation; angles are in the device frame, not screen pixels. */
export type SensorSample = { alpha: number | null; beta: number | null; gamma: number | null };
export type MeasurementMode = 'inclination' | 'rotation';
export type ContactEdge = 'long' | 'short';
export const wrapDegrees = (angle: number): number => ((angle + 180) % 360 + 360) % 360 - 180;
export function sensorAngle(sample: SensorSample, mode: MeasurementMode, edge: ContactEdge): number | null {
  const { alpha, beta, gamma } = sample;
  if (beta == null || gamma == null || !Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
  const b = beta * Math.PI / 180, g = gamma * Math.PI / 180;
  const gx = -Math.cos(b) * Math.sin(g), gy = Math.sin(b), gz = Math.cos(b) * Math.cos(g);
  if (mode === 'inclination') {
    // The selected contact edge must stay in the movement plane. Reject the edge-on singularity.
    const along = edge === 'long' ? gy : gx;
    if (Math.hypot(along, gz) < 0.2) return null;
    return Math.atan2(-gz, along) * 180 / Math.PI;
  }
  // Heading is only meaningful here with the phone approximately horizontal (within ~25°).
  if (alpha == null || !Number.isFinite(alpha) || gz < Math.cos(25 * Math.PI / 180)) return null;
  const a = alpha * Math.PI / 180;
  const r00 = Math.cos(a) * Math.cos(g) - Math.sin(a) * Math.sin(b) * Math.sin(g);
  const r10 = Math.sin(a) * Math.cos(g) + Math.cos(a) * Math.sin(b) * Math.sin(g);
  return Math.atan2(r10, r00) * 180 / Math.PI;
}
export function smoothAngle(previous: number, next: number, elapsedMs: number): number {
  const fraction = 1 - Math.exp(-Math.max(0, elapsedMs) / 100);
  return previous + wrapDegrees(next - previous) * fraction;
}
/** Angle between the selected edge and the vertical, 0–90°, whichever end of the phone points up. */
export function verticalInclination(angle: number): number {
  const a = Math.abs(wrapDegrees(angle));
  return Math.min(a, 180 - a);
}
export const roundMeasurement = (value: number): number => Math.round(Math.abs(wrapDegrees(value)));
export function stableWindow(samples: { value: number; at: number }[], now: number): boolean {
  const recent = samples.filter(s => now - s.at <= 1000);
  if (recent.length < 5 || now - recent[0].at < 800) return false;
  const base = recent[0].value;
  const offsets = recent.map(s => wrapDegrees(s.value - base));
  return Math.max(...offsets) - Math.min(...offsets) <= 1;
}
