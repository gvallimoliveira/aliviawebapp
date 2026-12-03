/** W3C intrinsic Z-X'-Y'' rotation; angles are in the device frame, not screen pixels. */
export type SensorSample = { alpha: number | null; beta: number | null; gamma: number | null };
export type MeasurementMode = 'inclination' | 'rotation';
export type ContactEdge = 'long' | 'short';
export const wrapDegrees = (angle: number): number => ((angle + 180) % 360 + 360) % 360 - 180;
export type TiltPlane = 'depth' | 'screen';
/** Selected edge against gravity: angle from the vertical plus its projection on the two planes it can tilt in. */
export type TiltState = { vertical: number; depth: number | null; screen: number | null; through: number; within: number };
const DEG = 180 / Math.PI;
function gravity(sample: SensorSample) {
  const { beta, gamma } = sample;
  if (beta == null || gamma == null || !Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
  const b = beta / DEG, g = gamma / DEG;
  return { gx: -Math.cos(b) * Math.sin(g), gy: Math.sin(b), gz: Math.cos(b) * Math.cos(g) };
}
/**
 * The edge can tilt through the screen (depth: forward/backward) or within the screen plane (sideways, e.g. the
 * phone on the tibia with the screen facing the examiner). Each projection is null at its own singularity.
 */
export function tiltState(sample: SensorSample, edge: ContactEdge): TiltState | null {
  const v = gravity(sample);
  if (!v) return null;
  const along = edge === 'long' ? v.gy : v.gx, within = edge === 'long' ? v.gx : v.gy, through = -v.gz;
  const project = (side: number) => Math.hypot(along, side) < 0.2 ? null : Math.atan2(side, along) * DEG;
  return { vertical: Math.atan2(Math.hypot(within, through), Math.abs(along)) * DEG, depth: project(through), screen: project(within), through, within };
}
const otherPlane = (plane: TiltPlane): TiltPlane => plane === 'depth' ? 'screen' : 'depth';
const sideOf = (state: TiltState, plane: TiltPlane) => plane === 'depth' ? state.through : state.within;
function preferPlane(current: number, candidate: number, previous: TiltPlane, usable: boolean, stuck: boolean): TiltPlane {
  if (!usable) return previous;
  // Sticky choice: change plane only when the other one clearly dominates (about 6 degrees and 1.5x).
  return stuck || (candidate > 0.1 && candidate > current * 1.5) ? otherPlane(previous) : previous;
}
/** Without a zero: the plane gravity is leaning in. */
export function dominantPlane(state: TiltState, previous: TiltPlane): TiltPlane {
  const other = otherPlane(previous);
  return preferPlane(Math.abs(sideOf(state, previous)), Math.abs(sideOf(state, other)), previous, state[other] != null, state[previous] == null);
}
/** With a zero: the plane where the edge actually moved since the zero, so a constant lean in the other plane is ignored. */
export function movementPlane(state: TiltState, zero: TiltState, previous: TiltPlane): TiltPlane {
  const other = otherPlane(previous);
  const moved = (plane: TiltPlane) => Math.abs(sideOf(state, plane) - sideOf(zero, plane));
  return preferPlane(moved(previous), moved(other), previous, state[other] != null && zero[other] != null, state[previous] == null);
}
/**
 * Plane lock (trial). Set to false to return to the previous behaviour: the plane keeps following the movement
 * after a zero and the plane chip disappears. Nothing else depends on it.
 */
export const PLANE_LOCK_ENABLED = true;
/** auto: locks on the first movement after a zero; depth/screen: the examiner fixes the plane. */
export type PlaneMode = 'auto' | TiltPlane;
// Gravity-component change of about 4 degrees: enough to tell the test movement from hand tremor.
const LOCK_THRESHOLD = 0.07;
/** After a zero: null until the edge moved about 4 degrees, then the plane that moved most, chosen once. */
export function lockPlane(state: TiltState, zero: TiltState): TiltPlane | null {
  const moved = (plane: TiltPlane) => state[plane] != null && zero[plane] != null ? Math.abs(sideOf(state, plane) - sideOf(zero, plane)) : -1;
  const depth = moved('depth'), screen = moved('screen');
  if (Math.max(depth, screen) < LOCK_THRESHOLD) return null;
  return screen > depth ? 'screen' : 'depth';
}
// Leaning this far out of the measurement plane is handling (tilting the phone to read the screen), not the test.
const OFF_PLANE_LIMIT = 25;
/**
 * True when the phone left the measurement plane since the reference (no reference: the plane is vertical).
 * The in-plane projection inflates as the phone leans out of the plane, so that number must not be shown.
 */
export function offPlane(state: TiltState, plane: TiltPlane, zero: TiltState | null): boolean {
  const lean = (tilt: TiltState) => Math.asin(Math.max(-1, Math.min(1, sideOf(tilt, otherPlane(plane))))) * DEG;
  return Math.abs(lean(state) - (zero ? lean(zero) : 0)) > OFF_PLANE_LIMIT;
}
export function sensorAngle(sample: SensorSample, mode: MeasurementMode, edge: ContactEdge, plane: TiltPlane = 'depth'): number | null {
  if (mode === 'inclination') return tiltState(sample, edge)?.[plane] ?? null;
  const { alpha } = sample, v = gravity(sample);
  if (!v) return null;
  const b = (sample.beta as number) / DEG, g = (sample.gamma as number) / DEG;
  // Heading is only meaningful here with the phone approximately horizontal (within ~25°).
  if (alpha == null || !Number.isFinite(alpha) || v.gz < Math.cos(25 / DEG)) return null;
  const a = alpha / DEG;
  const r00 = Math.cos(a) * Math.cos(g) - Math.sin(a) * Math.sin(b) * Math.sin(g);
  const r10 = Math.sin(a) * Math.cos(g) + Math.cos(a) * Math.sin(b) * Math.sin(g);
  return Math.atan2(r10, r00) * DEG;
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
