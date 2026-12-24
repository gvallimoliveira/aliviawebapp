import type { ContactEdge, MeasurementMode } from '@/lib/inclinometer';
import type { MeasurementSide } from './temporaryMeasurements';

// One capture per side of a side-to-side test. The method (mode, edge, reference) is stored with each side
// so two sides taken differently are never compared as if they were the same measurement.
export type SideCapture = { degrees: number; mode: MeasurementMode; edge: ContactEdge; reference: 'zero' | 'vertical' | 'horizontal'; at: number };
export const TEST_LABELS = ['lunge', 'hip_ir', 'hip_er', 'shoulder_ir', 'shoulder_er', 'flexion', 'extension', 'cervical_rotation', 'thoracic_rotation', 'knee_kept'] as const;
// Flexion and extension can name their joint (`<joint>_<movement>`); the generic labels stay valid so older saved
// tests keep opening. The former paired knee-extension option also remains valid for old captures.
export const JOINT_MOVEMENTS = ['flexion', 'extension'] as const;
export const JOINTS = ['shoulder', 'hip', 'knee'] as const;
export type JointMovement = typeof JOINT_MOVEMENTS[number];
export type Joint = typeof JOINTS[number];
export type JointLabel = `${Joint}_${JointMovement}`;
// Retain the old label only for saved measurements; never relabel a lateral tilt as rotation.
export type TestLabel = typeof TEST_LABELS[number] | JointLabel | 'cervical_tilt';
export const jointLabel = (movement: JointMovement, joint: Joint): JointLabel => `${joint}_${movement}`;
// The test selector lists full names by body region; a label missing here (legacy) is still shown when in use.
export const TEST_GROUPS: readonly { group: 'ankle' | 'knee' | 'hip' | 'shoulder' | 'spine' | 'other'; labels: readonly TestLabel[] }[] = [
  { group: 'ankle', labels: ['lunge'] },
  { group: 'knee', labels: ['knee_flexion', 'knee_kept'] },
  { group: 'hip', labels: ['hip_flexion', 'hip_extension', 'hip_ir', 'hip_er'] },
  { group: 'shoulder', labels: ['shoulder_flexion', 'shoulder_extension', 'shoulder_ir', 'shoulder_er'] },
  { group: 'spine', labels: ['cervical_rotation', 'thoracic_rotation'] },
  { group: 'other', labels: ['flexion', 'extension'] },
];
// KEPT reads a rigid bar across both heels: its angle is already the deficit, not one knee at a time.
export const isSingleMeasurement = (label?: TestLabel): boolean => label === 'knee_kept';
// Only tests with one usual way of measuring preset the sensor (owner's clinical call): lunge and prone hip
// internal rotation read the tibia against gravity with the phone upright, cervical rotation reads heading.
// KEPT reads the long edge against the horizontal with the phone flat at the centre of the bar.
// Every other test can be done in several ways and decides nothing, so the examiner's current choice stays.
// A preset is a starting point: Settings can change it, and each capture stores the method actually used.
export type SensorPreset = { mode: MeasurementMode; edge?: ContactEdge; reference?: 'horizontal' };
export function sensorPreset(label?: TestLabel): SensorPreset | null {
  if (label === 'lunge' || label === 'hip_ir') return { mode: 'inclination', edge: 'long' };
  if (label === 'cervical_rotation') return { mode: 'rotation' };
  if (label === 'knee_kept') return { mode: 'inclination', edge: 'long', reference: 'horizontal' };
  return null;
}
// Mobility-table rows are free text: cervical rotation and KEPT have one explicit protocol.
export const sensorPresetForName = (name: string): SensorPreset | null => {
  if (/\bkept\b/i.test(name)) return sensorPreset('knee_kept');
  return /rota[cç][aã]o|rotation|rotaci[oó]n/i.test(name) && /cervical/i.test(name) ? { mode: 'rotation' } : null;
};
export const isTestLabel = (value: unknown): value is TestLabel => value === 'cervical_tilt' ||
  (TEST_LABELS as readonly unknown[]).includes(value) ||
  JOINTS.some(joint => JOINT_MOVEMENTS.some(movement => value === jointLabel(movement, joint)));
export type ComparisonTest = { id: number; label?: TestLabel; left?: SideCapture; right?: SideCapture; single?: SideCapture };
export type ComparisonState = { enabled: boolean; tests: ComparisonTest[]; active: number; side: MeasurementSide };
export type SideComparison =
  | { comparable: false }
  | { comparable: true; difference: number; percent: number | null; smaller: MeasurementSide | null };

export const MAX_COMPARISON_TESTS = 4;
export const COMPARISON_KEY = 'alivia:inclinometer:tab-comparisons:v1';
// Side-to-side comparison is the default view; Free is opt-in and only an explicit stored choice turns it on.
export const emptyComparison = (enabled = true): ComparisonState => ({ enabled, tests: [{ id: 1 }], active: 0, side: 'left' });
const other = (side: MeasurementSide): MeasurementSide => side === 'left' ? 'right' : 'left';
export const isComplete = (test: ComparisonTest): boolean => isSingleMeasurement(test.label) ? test.single != null : test.left != null && test.right != null;

// Only shoulder rotations share a measurement position; hip rotations finish both sides separately.
const ROTATION_PAIRS: readonly (readonly TestLabel[])[] = [['shoulder_er', 'shoulder_ir']];
// The tests finished together with this one: its rotation partners in the battery, or the test alone.
function batteryGroup(tests: ComparisonTest[], index: number): number[] {
  const pair = ROTATION_PAIRS.find(labels => labels.includes(tests[index]?.label));
  return tests.map((_, i) => i).filter(i => i === index || (pair != null && pair.includes(tests[i].label)));
}
// Saves the capture on the selected side. A repeat stays where the examiner chose. A first capture finishes
// the test's group before anything else: same side through the rotation partners, then the other side of the
// group. KEPT is the exception: one bilateral capture completes it, with no side or percentage.
export function recordSide(state: ComparisonState, capture: SideCapture): ComparisonState {
  const current = state.tests[state.active];
  const single = isSingleMeasurement(current?.label);
  const repeat = single ? current.single != null : current?.[state.side] != null;
  const tests = state.tests.map((test, i) => i === state.active ? single ? { ...test, single: capture } : { ...test, [state.side]: capture } : test);
  if (repeat) return { ...state, tests };
  if (single) {
    const next = tests.map((_, i) => (state.active + 1 + i) % tests.length).find(i => !isComplete(tests[i]));
    if (next == null) return { ...state, tests };
    const nextSide = isSingleMeasurement(tests[next].label) || tests[next][state.side] == null ? state.side : other(state.side);
    return { ...state, tests, active: next, side: nextSide };
  }
  const group = batteryGroup(tests, state.active);
  const at = group.indexOf(state.active);
  const sameSide = group.map((_, i) => group[(at + 1 + i) % group.length]).find(i => tests[i][state.side] == null);
  if (sameSide != null) return { ...state, tests, active: sameSide };
  const far = other(state.side);
  const crossing = group.find(i => tests[i][far] == null);
  if (crossing != null) return { ...state, tests, active: crossing, side: far };
  const next = tests.map((_, i) => (state.active + 1 + i) % tests.length).find(i => !isComplete(tests[i]));
  if (next == null) return { ...state, tests };
  return { ...state, tests, active: next, side: tests[next][state.side] == null ? state.side : far };
}
// Tests can be queued empty so the whole battery is named before measuring, keeping the side in use. Only when
// every test so far is finished does the new one start on the left again.
export const canAddTest = (state: ComparisonState) => state.tests.length < MAX_COMPARISON_TESTS;
export function shoulderComplement(state: ComparisonState): TestLabel | null {
  const label = state.tests[state.active]?.label;
  const partner = label === 'shoulder_er' ? 'shoulder_ir' : label === 'shoulder_ir' ? 'shoulder_er' : null;
  return partner && canAddTest(state) && !state.tests.some(test => test.label === partner) ? partner : null;
}
// Adding the complementary movement must not move the examiner or reset the current sensor method.
export function addShoulderComplement(state: ComparisonState): ComparisonState {
  const label = shoulderComplement(state);
  if (!label) return state;
  const tests = [...state.tests, { id: Math.max(...state.tests.map(test => test.id)) + 1, label }];
  return { ...state, tests };
}
export type ShoulderTrom = { comparable: false } | { comparable: true; left: number; right: number; difference: number; band: 'desired' | 'reference' | 'above' };
export function shoulderTrom(tests: ComparisonTest[]): ShoulderTrom | null {
  const external = tests.filter(test => test.label === 'shoulder_er');
  const internal = tests.filter(test => test.label === 'shoulder_ir');
  // Multiple copies have no explicit pairing: never silently combine unrelated attempts.
  if (external.length !== 1 || internal.length !== 1) return null;
  const [er, ir] = [external[0], internal[0]];
  if (!er.left || !er.right || !ir.left || !ir.right) return null;
  const captures = [er.left, er.right, ir.left, ir.right];
  const method = captures[0];
  if (captures.some(capture => capture.mode !== method.mode || capture.reference !== method.reference ||
    (method.mode === 'inclination' && capture.edge !== method.edge))) return { comparable: false };
  const round = (value: number) => Math.round(value * 10) / 10;
  const left = round(er.left.degrees + ir.left.degrees);
  const right = round(er.right.degrees + ir.right.degrees);
  const difference = round(Math.abs(left - right));
  return { comparable: true, left, right, difference, band: difference <= 5 ? 'desired' : difference <= 10 ? 'reference' : 'above' };
}
export function addTest(state: ComparisonState): ComparisonState {
  if (!canAddTest(state)) return state;
  const id = Math.max(...state.tests.map(t => t.id)) + 1;
  const paired = state.tests.every(isComplete);
  return { ...state, tests: [...state.tests, { id }], active: state.tests.length, side: paired ? 'left' : state.side };
}
// Changing test never changes the side: the examiner stays on one limb, and a silent flip would file the
// next capture under the wrong side.
export function selectTest(state: ComparisonState, index: number): ComparisonState {
  return state.tests[index] ? { ...state, active: index } : state;
}
// The bin removes only the test on screen and renumbers the rest, so names stay 1..n; the last test left is
// emptied instead of removed. The side in use is kept.
export function removeTest(state: ComparisonState): ComparisonState {
  if (state.tests.length <= 1) return { ...state, tests: [{ id: 1 }], active: 0 };
  const tests = state.tests.filter((_, i) => i !== state.active).map((test, i) => ({ ...test, id: i + 1 }));
  return { ...state, tests, active: Math.min(state.active, tests.length - 1) };
}
export const selectSide = (state: ComparisonState, side: MeasurementSide): ComparisonState => ({ ...state, side });
// A measured test cannot switch between paired and single capture, which would hide or relabel saved values.
export const labelTest = (state: ComparisonState, label?: TestLabel): ComparisonState => {
  const current = state.tests[state.active];
  const measured = current?.left != null || current?.right != null || current?.single != null;
  if (measured && isSingleMeasurement(current.label) !== isSingleMeasurement(label)) return state;
  return { ...state, tests: state.tests.map((test, i) => i === state.active ? { ...test, label } : test) };
};

// Difference in degrees is the primary result; the percentage is relative to the larger side and is
// omitted when both are 0. Sides taken with a different method are not comparable.
export function compareSides(test: ComparisonTest): SideComparison | null {
  const { left, right } = test;
  if (!left || !right) return null;
  if (left.mode !== right.mode || left.reference !== right.reference || (left.mode === 'inclination' && left.edge !== right.edge)) return { comparable: false };
  const difference = Math.abs(left.degrees - right.degrees);
  const larger = Math.max(left.degrees, right.degrees);
  return { comparable: true, difference, percent: larger > 0 ? Math.round(difference / larger * 100) : null,
    smaller: difference === 0 ? null : left.degrees < right.degrees ? 'left' : 'right' };
}

const validCapture = (c: unknown): c is SideCapture => {
  const v = c as SideCapture;
  return v != null && typeof v === 'object' && typeof v.degrees === 'number' && Number.isFinite(v.degrees) && v.degrees >= 0 && v.degrees <= 180 &&
    (v.mode === 'inclination' || v.mode === 'rotation') && (v.edge === 'long' || v.edge === 'short') &&
    (v.reference === 'zero' || ((v.reference === 'vertical' || v.reference === 'horizontal') && v.mode === 'inclination')) &&
    typeof v.at === 'number' && Number.isFinite(v.at) && v.at > 0;
};
export function readComparison(storage: Pick<Storage, 'getItem'>): ComparisonState {
  try {
    const raw = JSON.parse(storage.getItem(COMPARISON_KEY) ?? 'null');
    if (raw == null || typeof raw !== 'object' || !Array.isArray(raw.tests)) return emptyComparison();
    const seen = new Set<number>();
    const tests: ComparisonTest[] = [];
    for (const t of raw.tests.slice(0, MAX_COMPARISON_TESTS)) {
      if (t == null || typeof t !== 'object' || !Number.isInteger(t.id) || t.id < 1 || seen.has(t.id)) continue;
      if ((t.left !== undefined && !validCapture(t.left)) || (t.right !== undefined && !validCapture(t.right)) || (t.single !== undefined && !validCapture(t.single))) continue;
      seen.add(t.id);
      const label = isTestLabel(t.label) ? t.label : undefined;
      tests.push({ id: t.id, ...(label ? { label } : {}), ...(t.left ? { left: t.left } : {}), ...(t.right ? { right: t.right } : {}), ...(t.single ? { single: t.single } : {}) });
    }
    if (tests.length === 0) return emptyComparison(raw.enabled !== false);
    const active = Number.isInteger(raw.active) && raw.active >= 0 && raw.active < tests.length ? raw.active : 0;
    return { enabled: raw.enabled !== false, tests, active, side: raw.side === 'right' ? 'right' : 'left' };
  } catch { return emptyComparison(); }
}
