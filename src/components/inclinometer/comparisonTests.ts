import type { ContactEdge, MeasurementMode } from '@/lib/inclinometer';
import type { MeasurementSide } from './temporaryMeasurements';

// One capture per side of a side-to-side test. The method (mode, edge, reference) is stored with each side
// so two sides taken differently are never compared as if they were the same measurement.
export type SideCapture = { degrees: number; mode: MeasurementMode; edge: ContactEdge; reference: 'zero' | 'vertical'; at: number };
export const TEST_LABELS = ['lunge', 'hip_ir', 'hip_er', 'shoulder_ir', 'shoulder_er', 'flexion', 'extension', 'cervical_rotation', 'thoracic_rotation'] as const;
// Retain the old label only for saved measurements; never relabel a lateral tilt as rotation.
export type TestLabel = typeof TEST_LABELS[number] | 'cervical_tilt';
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

// Saves the capture on the selected side. A repeat stays where the examiner chose. A first capture moves down
// the same side (next test still missing it, wrapping around) and crosses to the other side only when this one
// is complete: in the clinic one limb is measured through every test before walking around the table.
export function recordSide(state: ComparisonState, capture: SideCapture): ComparisonState {
  const repeat = state.tests[state.active]?.[state.side] != null;
  const tests = state.tests.map((test, i) => i === state.active ? { ...test, [state.side]: capture } : test);
  if (repeat) return { ...state, tests };
  const sameSide = tests.map((_, i) => (state.active + 1 + i) % tests.length).find(i => tests[i][state.side] == null);
  if (sameSide != null) return { ...state, tests, active: sameSide };
  const far = other(state.side);
  const pending = tests.findIndex(test => test[far] == null);
  return pending < 0 ? { ...state, tests } : { ...state, tests, active: pending, side: far };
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
export const selectSide = (state: ComparisonState, side: MeasurementSide): ComparisonState => ({ ...state, side });
// Labels describe the examiner's test only: they never select a sensor mode or change captures.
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
      const label = (t.label === 'cervical_tilt' || TEST_LABELS.includes(t.label)) ? t.label as TestLabel : undefined;
      tests.push({ id: t.id, ...(label ? { label } : {}), ...(t.left ? { left: t.left } : {}), ...(t.right ? { right: t.right } : {}) });
    }
    if (tests.length === 0) return emptyComparison(raw.enabled !== false);
    const active = Number.isInteger(raw.active) && raw.active >= 0 && raw.active < tests.length ? raw.active : 0;
    return { enabled: raw.enabled !== false, tests, active, side: raw.side === 'right' ? 'right' : 'left' };
  } catch { return emptyComparison(); }
}
