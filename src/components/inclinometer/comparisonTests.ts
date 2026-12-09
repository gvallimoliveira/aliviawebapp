import type { ContactEdge, MeasurementMode } from '@/lib/inclinometer';
import type { MeasurementSide } from './temporaryMeasurements';

// One capture per side of a side-to-side test. The method (mode, edge, reference) is stored with each side
// so two sides taken differently are never compared as if they were the same measurement.
export type SideCapture = { degrees: number; mode: MeasurementMode; edge: ContactEdge; reference: 'zero' | 'vertical'; at: number };
export const TEST_LABELS = ['lunge', 'hip_ir', 'hip_er', 'shoulder_ir', 'shoulder_er', 'flexion', 'extension', 'cervical_rotation', 'thoracic_rotation'] as const;
// Flexion and extension can name their joint (`<joint>_<movement>`); the generic labels stay valid so older saved
// tests keep opening.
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
  { group: 'knee', labels: ['knee_flexion', 'knee_extension'] },
  { group: 'hip', labels: ['hip_flexion', 'hip_extension', 'hip_ir', 'hip_er'] },
  { group: 'shoulder', labels: ['shoulder_flexion', 'shoulder_extension', 'shoulder_ir', 'shoulder_er'] },
  { group: 'spine', labels: ['cervical_rotation', 'thoracic_rotation'] },
  { group: 'other', labels: ['flexion', 'extension'] },
];
// Choosing a test opens the sensor in the measurement type that test uses, so the examiner does not decide twice.
// It is a starting point only: Settings can change it, and each capture stores the method actually used. The
// contact edge is preset only where the examiner asked for it; the patient's position is never assumed.
export type SensorPreset = { mode: MeasurementMode; edge?: ContactEdge };
const ROTATION_TESTS: readonly TestLabel[] = ['hip_ir', 'hip_er', 'shoulder_ir', 'shoulder_er', 'cervical_rotation', 'thoracic_rotation'];
export function sensorPreset(label?: TestLabel): SensorPreset | null {
  if (!label) return null;
  if (ROTATION_TESTS.includes(label)) return { mode: 'rotation' };
  if (label === 'lunge') return { mode: 'inclination', edge: 'long' };
  if (label === 'knee_flexion') return { mode: 'inclination', edge: 'short' };
  return { mode: 'inclination' };
}
// Mobility-table rows are free text: only a row that names a rotation opens in rotation, anything else keeps
// the examiner's current choice.
export const sensorPresetForName = (name: string): SensorPreset | null =>
  /rota[cç][aã]o|rotation|rotaci[oó]n/i.test(name) ? { mode: 'rotation' } : null;
export const isTestLabel = (value: unknown): value is TestLabel => value === 'cervical_tilt' ||
  (TEST_LABELS as readonly unknown[]).includes(value) ||
  JOINTS.some(joint => JOINT_MOVEMENTS.some(movement => value === jointLabel(movement, joint)));
export type ComparisonTest = { id: number; label?: TestLabel; left?: SideCapture; right?: SideCapture };
export type ComparisonState = { enabled: boolean; tests: ComparisonTest[]; active: number; side: MeasurementSide };
export type SideComparison =
  | { comparable: false }
  | { comparable: true; difference: number; percent: number | null; smaller: MeasurementSide | null };

export const MAX_COMPARISON_TESTS = 4;
export const COMPARISON_KEY = 'alivia:inclinometer:tab-comparisons:v1';
// Side-to-side comparison is the default view; Free is opt-in and only an explicit stored choice turns it on.
export const emptyComparison = (enabled = true): ComparisonState => ({ enabled, tests: [{ id: 1 }], active: 0, side: 'left' });
const other = (side: MeasurementSide): MeasurementSide => side === 'left' ? 'right' : 'left';

// Only shoulder rotations share a measurement position; hip rotations finish both sides separately.
const ROTATION_PAIRS: readonly (readonly TestLabel[])[] = [['shoulder_er', 'shoulder_ir']];
// The tests finished together with this one: its rotation partners in the battery, or the test alone.
function batteryGroup(tests: ComparisonTest[], index: number): number[] {
  const pair = ROTATION_PAIRS.find(labels => labels.includes(tests[index]?.label));
  return tests.map((_, i) => i).filter(i => i === index || (pair != null && pair.includes(tests[i].label)));
}
// Saves the capture on the selected side. A repeat stays where the examiner chose. A first capture finishes
// the test's group before anything else: same side through the rotation partners, then the other side of the
// group. Any other test is its own group, so it simply crosses to the other side. Only a finished group moves
// on to the next test still missing a side, keeping the side in use when that test lacks it.
export function recordSide(state: ComparisonState, capture: SideCapture): ComparisonState {
  const repeat = state.tests[state.active]?.[state.side] != null;
  const tests = state.tests.map((test, i) => i === state.active ? { ...test, [state.side]: capture } : test);
  if (repeat) return { ...state, tests };
  const group = batteryGroup(tests, state.active);
  const at = group.indexOf(state.active);
  const sameSide = group.map((_, i) => group[(at + 1 + i) % group.length]).find(i => tests[i][state.side] == null);
  if (sameSide != null) return { ...state, tests, active: sameSide };
  const far = other(state.side);
  const crossing = group.find(i => tests[i][far] == null);
  if (crossing != null) return { ...state, tests, active: crossing, side: far };
  const next = tests.map((_, i) => (state.active + 1 + i) % tests.length).find(i => tests[i].left == null || tests[i].right == null);
  if (next == null) return { ...state, tests };
  return { ...state, tests, active: next, side: tests[next][state.side] == null ? state.side : far };
}
// Tests can be queued empty so the whole battery is named before measuring, keeping the side in use. Only when
// every test so far is a finished pair does the new one start on the left again.
export const canAddTest = (state: ComparisonState) => state.tests.length < MAX_COMPARISON_TESTS;
export function addTest(state: ComparisonState): ComparisonState {
  if (!canAddTest(state)) return state;
  const id = Math.max(...state.tests.map(t => t.id)) + 1;
  const paired = state.tests.every(test => test.left != null && test.right != null);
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
// Labels never change captures already taken; the sensor preset for a label lives in `sensorPreset`.
export const labelTest = (state: ComparisonState, label?: TestLabel): ComparisonState => ({ ...state,
  tests: state.tests.map((test, i) => i === state.active ? { ...test, label } : test),
});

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
    (v.reference === 'zero' || (v.reference === 'vertical' && v.mode === 'inclination')) &&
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
      if ((t.left !== undefined && !validCapture(t.left)) || (t.right !== undefined && !validCapture(t.right))) continue;
      seen.add(t.id);
      const label = isTestLabel(t.label) ? t.label : undefined;
      tests.push({ id: t.id, ...(label ? { label } : {}), ...(t.left ? { left: t.left } : {}), ...(t.right ? { right: t.right } : {}) });
    }
    if (tests.length === 0) return emptyComparison(raw.enabled !== false);
    const active = Number.isInteger(raw.active) && raw.active >= 0 && raw.active < tests.length ? raw.active : 0;
    return { enabled: raw.enabled !== false, tests, active, side: raw.side === 'right' ? 'right' : 'left' };
  } catch { return emptyComparison(); }
}
