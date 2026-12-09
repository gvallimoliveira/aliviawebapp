import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addTest, emptyComparison, isSingleMeasurement, labelTest, readComparison, recordSide, sensorPreset, sensorPresetForName, TEST_GROUPS, type SideCapture } from '@/components/inclinometer/comparisonTests';
import { mergePendingIntoRom, readPending, rowsFromComparison, savePending } from '@/components/inclinometer/pendingImport';
import { useInclinometer } from '@/components/inclinometer/useInclinometer';
import ComparisonPanel from '@/components/inclinometer/ComparisonPanel';
import RomTable from '@/components/assessment/RomTable';
import pt from '@/locales/pt.json';

vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => pt[key as keyof typeof pt] ?? key }) }));
const cap = (degrees = 5): SideCapture => ({ degrees, mode: 'inclination', edge: 'long', reference: 'horizontal', at: 1000 + degrees });
let now = 0;
beforeEach(() => {
  now = 0; localStorage.clear();
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  class Orientation extends Event {
    alpha: number; beta: number; gamma: number;
    constructor(type: string, init: { alpha: number; beta: number; gamma: number }) { super(type); this.alpha = init.alpha; this.beta = init.beta; this.gamma = init.gamma; }
  }
  vi.stubGlobal('DeviceOrientationEvent', Orientation);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function sample(beta: number) {
  act(() => { for (let i = 0; i < 30; i++) { now += 50; window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta, gamma: 0 })); } });
}

describe('KEPT single knee-extension deficit', () => {
  it('replaces the paired knee-extension option for new tests and keeps the old label readable', () => {
    const offered = TEST_GROUPS.flatMap(group => group.labels);
    expect(offered).toContain('knee_kept');
    expect(offered).not.toContain('knee_extension');
    expect(sensorPreset('knee_kept')).toEqual({ mode: 'inclination', edge: 'long', reference: 'horizontal' });
    expect(sensorPreset('knee_extension')).toBeNull();
    expect(sensorPresetForName('Déficit de extensão de joelho (KEPT)')).toEqual(sensorPreset('knee_kept'));
    expect(isSingleMeasurement('knee_kept')).toBe(true);
  });

  it('records one bilateral capture without sides, persists it and never changes a measured test into a pair', () => {
    let state = labelTest(emptyComparison(), 'knee_kept');
    state = recordSide(state, cap(5));
    expect(state.tests[0]).toEqual({ id: 1, label: 'knee_kept', single: cap(5) });
    expect(state.tests[0].left).toBeUndefined();
    expect(state.tests[0].right).toBeUndefined();
    expect(readComparison({ getItem: () => JSON.stringify(state) })).toEqual(state);
    expect(labelTest(state, 'knee_flexion')).toBe(state);
    const repeated = recordSide(state, cap(7));
    expect(repeated.tests[0].single).toEqual(cap(7));
    expect(repeated.active).toBe(0);
  });

  it('moves to the next unfinished test after the single capture', () => {
    let state = addTest(labelTest(emptyComparison(), 'knee_kept'));
    state = labelTest(state, 'lunge');
    state = recordSide(state, cap(38));
    state = recordSide(state, cap(41));
    state = recordSide(state, cap(5));
    expect(state.active).toBe(0);
    expect(state.tests[0].single?.degrees).toBe(5);
    expect(state.tests[1].left?.degrees).toBe(38);
  });

  it('advances from KEPT to the side still missing in the next test', () => {
    let state = addTest(labelTest(emptyComparison(), 'knee_kept'));
    state = labelTest(state, 'lunge');
    state = recordSide(state, cap(38));
    expect(state.side).toBe('right');
    state = { ...state, active: 0, side: 'left' };
    state = recordSide(state, cap(5));
    expect(state.active).toBe(1);
    expect(state.side).toBe('right');
  });

  it('sends and applies one value without assigning it to either side or replacing an existing measurement', () => {
    const state = recordSide(labelTest(emptyComparison(), 'knee_kept'), cap(5));
    const rows = rowsFromComparison(state);
    expect(rows).toEqual([{ label: 'knee_kept', single: 5 }]);
    expect(savePending(localStorage, 'user-a', rows, Date.now())).toBe(true);
    expect(readPending(localStorage, 'user-a', Date.now())?.rows).toEqual(rows);
    const merged = mergePendingIntoRom([{ joint: '', leftValue: '', rightValue: '' }], [{ joint: 'Déficit de extensão de joelho (KEPT)', single: 5 }]);
    expect(merged).toEqual([{ joint: 'Déficit de extensão de joelho (KEPT)', leftValue: '', rightValue: '', singleValue: '5°' }]);
    const preserved = mergePendingIntoRom(merged, [{ joint: 'Déficit de extensão de joelho (KEPT)', single: 8 }]);
    expect(preserved).toHaveLength(2);
    expect(preserved[0].singleValue).toBe('5°');
  });

  it('shows one deficit value and no side buttons or percentage', () => {
    const state = recordSide(labelTest(emptyComparison(), 'knee_kept'), cap(5));
    render(<ComparisonPanel state={state} onChange={() => {}} onRemove={() => {}} justSaved={null} storageFailed={false} />);
    expect(screen.getByTestId('compare-single')).toHaveTextContent('Déficit de extensão5°');
    expect(screen.queryByTestId('compare-left')).toBeNull();
    expect(screen.queryByTestId('compare-right')).toBeNull();
    expect(screen.getByTestId('compare-result')).toHaveTextContent('Déficit de extensão: 5°');
    expect(screen.getByTestId('compare-result')).not.toHaveTextContent('%');
  });

  it('creates and displays a single mobility field without left/right values', () => {
    const onChange = vi.fn();
    render(<RomTable value={[{ joint: '', leftValue: '', rightValue: '' }]} onChange={onChange} disableImport />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Déficit de extensão de joelho (KEPT)' })[0]);
    expect(onChange).toHaveBeenCalledWith([{ joint: 'Déficit de extensão de joelho (KEPT)', leftValue: '', rightValue: '', singleValue: '' }]);
    cleanup();
    render(<RomTable value={[{ joint: 'Déficit de extensão de joelho (KEPT)', leftValue: '', rightValue: '', singleValue: '5°' }]} readOnly />);
    expect(screen.getByText('5°')).toBeInTheDocument();
    expect(screen.getByText('Medida única')).toBeInTheDocument();
  });

  it('reads zero with the phone flat and the heel-height deficit against the horizontal, without a tare', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long', 'auto', 'horizontal'));
    await act(async () => { await result.current.activate(); });
    sample(0);
    expect(result.current.angle).toBeCloseTo(0);
    expect(result.current.reference).toBe('horizontal');
    expect(result.current.canHold).toBe(true);
    sample(5);
    expect(result.current.angle).toBeCloseTo(5);
    let captured: ReturnType<typeof result.current.hold> = null;
    act(() => { captured = result.current.hold(true); });
    expect(captured).toEqual({ degrees: expect.closeTo(5, 1), reference: 'horizontal' });
  });
});
