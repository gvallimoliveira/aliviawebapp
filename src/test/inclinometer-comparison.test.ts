import { describe, expect, it } from 'vitest';
import { sensorPreset, sensorPresetForName, TEST_GROUPS, isTestLabel, addTest, removeTest, canAddTest, compareSides, COMPARISON_KEY, emptyComparison, labelTest, MAX_COMPARISON_TESTS, readComparison, recordSide, selectSide, selectTest, type SideCapture } from '@/components/inclinometer/comparisonTests';
const cap = (degrees: number, extra: Partial<SideCapture> = {}): SideCapture => ({ degrees, mode: 'inclination', edge: 'long', reference: 'vertical', at: 1700000000000 + degrees, ...extra });
describe('side-to-side inclinometer tests', () => {
  it.each(['cervical_rotation', 'thoracic_rotation'] as const)('persists %s without changing either captured side', label => {
    const state = recordSide(recordSide(emptyComparison(), cap(38)), cap(44));
    const labeled = labelTest(state, label);
    expect(readComparison({ getItem: () => JSON.stringify(labeled) })).toEqual(labeled);
    expect(labeled.tests[0]).toEqual({ ...state.tests[0], label });
  });
  it('keeps historical cervical lateral tilt identified without converting it to rotation', () => {
    const state = labelTest(recordSide(emptyComparison(), cap(38)), 'cervical_tilt');
    expect(readComparison({ getItem: () => JSON.stringify(state) }).tests[0]).toEqual(state.tests[0]);
  });
  it('labels only the selected test and preserves captures and measurement settings', () => {
    const state = addTest(recordSide(emptyComparison(), cap(38)));
    const labeled = labelTest(state, 'hip_ir');
    expect(labeled.tests[0]).toEqual(state.tests[0]);
    expect(labeled.tests[1].label).toBe('hip_ir');
    const captured = recordSide(labeled, cap(44));
    expect(captured.tests[1]).toMatchObject({ label: 'hip_ir', right: cap(44) });
    expect(labelTest(selectTest(captured, 1)).tests[1].label).toBeUndefined();
  });
  it('restores recognized labels and preserves legacy captures while rejecting unknown labels', () => {
    const state = labelTest(recordSide(emptyComparison(), cap(38)), 'lunge');
    expect(readComparison({ getItem: () => JSON.stringify(state) })).toEqual(state);
    expect(readComparison({ getItem: () => JSON.stringify({ ...state, tests: [{ ...state.tests[0], label: 'unknown' }] }) }).tests[0]).toEqual({ id: 1, left: cap(38) });
  });
  it('saves the first capture on the left, then moves to the right by itself', () => {
    let state = recordSide(emptyComparison(true), cap(38));
    expect(state.tests[0].left?.degrees).toBe(38);
    expect(state.side).toBe('right');
    state = recordSide(state, cap(44));
    expect(state.tests[0]).toMatchObject({ left: { degrees: 38 }, right: { degrees: 44 } });
  });
  it('repeats only the chosen side once both are filled', () => {
    let state = recordSide(recordSide(emptyComparison(true), cap(38)), cap(44));
    state = recordSide(selectSide(state, 'left'), cap(40));
    expect(state.tests[0]).toMatchObject({ left: { degrees: 40 }, right: { degrees: 44 } });
    expect(state.side).toBe('left');
  });
  it('shows the difference in degrees and the percentage relative to the larger side', () => {
    expect(compareSides({ id: 1, left: cap(38), right: cap(44) })).toEqual({ comparable: true, difference: 6, percent: 14, smaller: 'left' });
    expect(compareSides({ id: 1, left: cap(15), right: cap(10) })).toEqual({ comparable: true, difference: 5, percent: 33, smaller: 'right' });
    expect(compareSides({ id: 1, left: cap(85), right: cap(80) })).toEqual({ comparable: true, difference: 5, percent: 6, smaller: 'right' });
  });
  it('reports equal sides without a smaller side and no percentage when both are 0', () => {
    expect(compareSides({ id: 1, left: cap(40), right: cap(40) })).toEqual({ comparable: true, difference: 0, percent: 0, smaller: null });
    expect(compareSides({ id: 1, left: cap(0), right: cap(0) })).toEqual({ comparable: true, difference: 0, percent: null, smaller: null });
  });
  it('gives no result with one side missing', () => {
    expect(compareSides({ id: 1, left: cap(38) })).toBeNull();
  });
  it('does not compare sides measured with a different type, edge or reference', () => {
    expect(compareSides({ id: 1, left: cap(38), right: cap(44, { reference: 'zero' }) })).toEqual({ comparable: false });
    expect(compareSides({ id: 1, left: cap(38), right: cap(44, { edge: 'short' }) })).toEqual({ comparable: false });
    expect(compareSides({ id: 1, left: cap(38, { reference: 'zero' }), right: cap(44, { mode: 'rotation', reference: 'zero' }) })).toEqual({ comparable: false });
    expect(compareSides({ id: 1, left: cap(38, { mode: 'rotation', reference: 'zero' }), right: cap(44, { mode: 'rotation', reference: 'zero', edge: 'short' }) })).toMatchObject({ comparable: true, difference: 6 });
  });
  it('queues empty tests ahead of measuring, up to four, keeping the side in use', () => {
    let state = selectSide(emptyComparison(true), 'right');
    expect(canAddTest(state)).toBe(true);
    for (let i = 0; i < 6; i++) state = addTest(state);
    expect(state.tests).toHaveLength(MAX_COMPARISON_TESTS);
    expect(state.tests.map(t => t.id)).toEqual([1, 2, 3, 4]);
    expect(state).toMatchObject({ active: 3, side: 'right' });
    expect(canAddTest(state)).toBe(false);
    expect(readComparison({ getItem: () => JSON.stringify(state) })).toEqual(state);
  });
  const battery = (...labels: (Parameters<typeof labelTest>[1])[]) => labels.reduce((state, label, i) => labelTest(i === 0 ? state : addTest(state), label), emptyComparison(true));
  it('finishes both shoulder rotations on one side, then the other side, and only then enters the lunge', () => {
    let state = selectSide(selectTest(battery('shoulder_er', 'shoulder_ir', 'lunge'), 0), 'right');
    state = recordSide(state, cap(80));
    expect(state).toMatchObject({ active: 1, side: 'right' });
    state = recordSide(state, cap(60));
    expect(state).toMatchObject({ active: 0, side: 'left' });
    state = recordSide(state, cap(85));
    expect(state).toMatchObject({ active: 1, side: 'left' });
    state = recordSide(state, cap(70));
    expect(state).toMatchObject({ active: 2, side: 'left' });
    state = recordSide(state, cap(40));
    expect(state).toMatchObject({ active: 2, side: 'right' });
    state = recordSide(state, cap(42));
    expect(state).toMatchObject({ active: 2, side: 'right' });
    expect(state.tests).toMatchObject([{ left: { degrees: 85 }, right: { degrees: 80 } }, { left: { degrees: 70 }, right: { degrees: 60 } }, { left: { degrees: 40 }, right: { degrees: 42 } }]);
  });
  it.each(['hip_ir', 'hip_er'] as const)('finishes both sides of %s before changing hip rotation, from either starting side', label => {
    const partner = label === 'hip_ir' ? 'hip_er' : 'hip_ir';
    for (const side of ['left', 'right'] as const) {
      const far = side === 'left' ? 'right' : 'left';
      let state = selectSide(selectTest(battery(label, partner), 0), side);
      state = recordSide(state, cap(30));
      expect(state).toMatchObject({ active: 0, side: far });
      expect(state.tests[0][side]).toEqual(cap(30));
      expect(state.tests[1]).toEqual({ id: 2, label: partner });
      state = recordSide(state, cap(35));
      expect(state).toMatchObject({ active: 1, side: far });
      expect(state.tests[0][far]).toEqual(cap(35));
      state = recordSide(state, cap(40));
      expect(state).toMatchObject({ active: 1, side });
      state = recordSide(state, cap(45));
      expect(state.tests[1][far]).toEqual(cap(40));
      expect(state.tests[1][side]).toEqual(cap(45));
      expect(readComparison({ getItem: () => JSON.stringify(state) })).toEqual(state);
    }
  });
  it('never pairs a shoulder rotation with a hip rotation', () => {
    const state = selectTest(battery('shoulder_er', 'hip_ir'), 0);
    expect(recordSide(state, cap(30))).toMatchObject({ active: 0, side: 'right' });
  });
  it('does not chain tests that are not a rotation pair: each one crosses to its own other side first', () => {
    let state = selectSide(selectTest(battery('lunge', 'flexion', undefined), 0), 'right');
    state = recordSide(state, cap(40));
    expect(state).toMatchObject({ active: 0, side: 'left' });
    state = recordSide(state, cap(41));
    expect(state).toMatchObject({ active: 1, side: 'left' });
    state = recordSide(state, cap(42));
    expect(state).toMatchObject({ active: 1, side: 'right' });
    expect(recordSide(state, cap(43))).toMatchObject({ active: 2, side: 'right' });
  });
  it('a manual choice wins: starting on the lunge finishes it before the rotations', () => {
    let state = selectTest(battery('shoulder_er', 'shoulder_ir', 'lunge'), 2);
    state = recordSide(state, cap(40));
    expect(state).toMatchObject({ active: 2, side: 'right' });
    expect(recordSide(state, cap(42))).toMatchObject({ active: 0, side: 'right' });
  });
  it('the bin deletes only the test on screen, renumbers the rest and empties the last one left', () => {
    let state = recordSide(selectTest(battery('shoulder_er', 'shoulder_ir', 'lunge'), 1), cap(60));
    state = removeTest(selectTest(state, 0));
    expect(state.tests).toEqual([{ id: 1, label: 'shoulder_ir', left: cap(60) }, { id: 2, label: 'lunge' }]);
    expect(state.active).toBe(0);
    state = removeTest(selectTest(state, 1));
    expect(state).toMatchObject({ tests: [{ id: 1, label: 'shoulder_ir', left: cap(60) }], active: 0 });
    expect(removeTest(state).tests).toEqual([{ id: 1 }]);
    expect(readComparison({ getItem: () => JSON.stringify(removeTest(state)) }).tests).toEqual([{ id: 1 }]);
  });
  it('repeating a measured side in a battery stays on it', () => {
    let state = recordSide(selectSide(selectTest(addTest(emptyComparison(true)), 0), 'right'), cap(80));
    state = recordSide(selectSide(selectTest(state, 0), 'right'), cap(83));
    expect(state).toMatchObject({ active: 0, side: 'right' });
    expect(state.tests[0].right?.degrees).toBe(83);
    expect(state.tests[0].left).toBeUndefined();
    expect(state.tests[1].right).toBeUndefined();
  });
  it('keeps each test separate and keeps the working side when changing test', () => {
    let state = addTest(recordSide(emptyComparison(true), cap(38)));
    expect(state).toMatchObject({ active: 1, side: 'right' });
    state = recordSide(state, cap(20, { mode: 'rotation', reference: 'zero' }));
    expect(state.tests[0].right).toBeUndefined();
    expect(state.tests[1].right?.degrees).toBe(20);
    expect(selectTest(selectSide(state, 'left'), 0)).toMatchObject({ active: 0, side: 'left' });
    expect(selectTest(selectSide(state, 'right'), 1)).toMatchObject({ active: 1, side: 'right' });
    expect(selectTest(state, 9)).toBe(state);
  });
  it('starts a new test on the left again once every test so far is a finished pair', () => {
    const state = addTest(recordSide(recordSide(emptyComparison(true), cap(38)), cap(44)));
    expect(state).toMatchObject({ active: 1, side: 'left' });
  });
  it('reads the same tests after a reload and falls back to one empty test for invalid storage', () => {
    const state = recordSide(recordSide(emptyComparison(true), cap(38)), cap(44));
    sessionStorage.setItem(COMPARISON_KEY, JSON.stringify(state));
    expect(readComparison(sessionStorage)).toEqual(state);
    expect(readComparison({ getItem: () => '{bad' })).toEqual(emptyComparison());
    expect(readComparison({ getItem: () => { throw Error('blocked'); } })).toEqual(emptyComparison());
    expect(readComparison({ getItem: () => JSON.stringify({ enabled: true, tests: [{ id: 1, left: cap(999) }], active: 5, side: 'x' }) })).toEqual(emptyComparison(true));
    expect(readComparison({ getItem: () => JSON.stringify({ tests: [{ id: 1, left: cap(30, { mode: 'rotation' }) }] }) })).toEqual(emptyComparison());
  });
  it('opens on side-to-side comparison and keeps Free only when the user chose it', () => {
    expect(emptyComparison().enabled).toBe(true);
    expect(readComparison({ getItem: () => null }).enabled).toBe(true);
    expect(readComparison({ getItem: () => JSON.stringify({ tests: [{ id: 1, left: cap(38) }] }) }).enabled).toBe(true);
    expect(readComparison({ getItem: () => JSON.stringify({ enabled: false, tests: [{ id: 1, left: cap(38) }] }) }).enabled).toBe(false);
    expect(readComparison({ getItem: () => JSON.stringify({ enabled: false, tests: [] }) }).enabled).toBe(false);
  });
  it('presets the sensor only for the tests with one usual way of measuring', () => {
    expect(sensorPreset('lunge')).toEqual({ mode: 'inclination', edge: 'long' });
    // Prone hip internal rotation: phone upright on the leg, reading the tibia against gravity.
    expect(sensorPreset('hip_ir')).toEqual({ mode: 'inclination', edge: 'long' });
    expect(sensorPreset('cervical_rotation')).toEqual({ mode: 'rotation' });
    expect(sensorPreset('knee_kept')).toEqual({ mode: 'inclination', edge: 'long', reference: 'horizontal' });
    // Tests that can be done in several ways, and no test at all, decide nothing for the examiner.
    for (const label of ['hip_er', 'shoulder_ir', 'shoulder_er', 'thoracic_rotation', 'knee_flexion', 'shoulder_flexion', 'flexion', undefined] as const) expect(sensorPreset(label)).toBeNull();
    expect(sensorPresetForName('Rotação cervical · Esquerda')).toEqual({ mode: 'rotation' });
    expect(sensorPresetForName('Rotação interna de quadril · Direita')).toBeNull();
    expect(sensorPresetForName('Lunge · Direita')).toBeNull();
    expect(sensorPresetForName('Déficit de extensão de joelho (KEPT)')).toEqual({ mode: 'inclination', edge: 'long', reference: 'horizontal' });
  });
  it('offers every nameable test exactly once in the selector', () => {
    const offered = TEST_GROUPS.flatMap(group => group.labels);
    expect(new Set(offered).size).toBe(offered.length);
    expect(offered.every(isTestLabel)).toBe(true);
    expect(offered).toEqual(expect.arrayContaining(['lunge', 'hip_ir', 'hip_er', 'shoulder_ir', 'shoulder_er', 'knee_flexion', 'cervical_rotation', 'thoracic_rotation', 'flexion', 'extension']));
  });
  it('keeps a joint-named flexion through reload with its captures, and still crosses sides like any single test', () => {
    let state = labelTest(emptyComparison(), 'shoulder_flexion');
    state = recordSide(state, cap(150));
    expect(state).toMatchObject({ active: 0, side: 'right' });
    state = recordSide(state, cap(165));
    expect(readComparison({ getItem: () => JSON.stringify(state) })).toEqual(state);
    expect(state.tests[0]).toMatchObject({ label: 'shoulder_flexion', left: cap(150), right: cap(165) });
    // Older tabs saved the generic label: it must keep opening unchanged.
    const legacy = labelTest(recordSide(emptyComparison(), cap(38)), 'flexion');
    expect(readComparison({ getItem: () => JSON.stringify(legacy) }).tests[0].label).toBe('flexion');
  });
});
