import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Inclinometer from '@/components/inclinometer/Inclinometer';
import InclinometerDialog from '@/components/inclinometer/InclinometerDialog';
import ComparisonPanel from '@/components/inclinometer/ComparisonPanel';
import { emptyComparison, labelTest, sensorPreset } from '@/components/inclinometer/comparisonTests';
import pt from '@/locales/pt.json';
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => pt[key as keyof typeof pt] ?? key }) }));
let now = 0;
beforeEach(() => {
  now = 0; localStorage.clear();
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  class Orientation extends Event {
    alpha: number; beta = 0; gamma = 0;
    constructor(type: string, options: { alpha: number }) { super(type); this.alpha = options.alpha; }
  }
  vi.stubGlobal('DeviceOrientationEvent', Orientation);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function sample(alpha: number) {
  act(() => { for (let i = 0; i < 40; i++) { now += 50; window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta: 0, gamma: 0 })); } });
}
describe('explicit rotation reference across entries', () => {
  it.each(['manual', 'record', 'public'] as const)('%s requires explicit zero and captures only the measured change', async entry => {
    const apply = vi.fn(), capture = vi.fn();
    // Public: the chosen test sets rotation. Manual: the table row names a rotation. Record: an unnamed row
    // keeps inclination, and the examiner switches in Settings.
    if (entry === 'public') render(<Inclinometer continuous onCapture={capture} preset={sensorPreset('cervical_rotation')} />);
    else render(<InclinometerDialog open onOpenChange={() => {}} targetLabel={entry === 'manual' ? 'Rotação cervical · Esquerda' : entry} onApply={apply} />);
    expect(screen.queryByRole('button', { name: 'Rotação' })).toBeNull();
    if (entry === 'record') {
      expect(screen.getByTestId('mode-summary')).toHaveTextContent(/Inclinação\s*· Em pé/);
      fireEvent.click(screen.getByRole('button', { name: pt['inclinometer.settings'] }));
      fireEvent.click(screen.getByRole('button', { name: 'Rotação' }));
      fireEvent.click(screen.getByRole('button', { name: pt['inclinometer.settings_done'] }));
    }
    expect(screen.getByTestId('mode-summary')).toHaveTextContent('Rotação');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: pt['inclinometer.activate'] })); });
    sample(54);
    expect(screen.getByTestId('angle-reading')).toHaveTextContent('—°');
    expect(screen.getByRole('button', { name: '2. Congelar' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '1. Zerar' }));
    expect(screen.getByTestId('angle-reading')).toHaveTextContent('0°');
    sample(94);
    fireEvent.click(screen.getByRole('button', { name: '2. Congelar' }));
    if (entry === 'public') {
      expect(capture).toHaveBeenCalledWith(expect.objectContaining({ degrees: 40, reference: 'zero' }));
      expect(screen.getByRole('button', { name: '2. Congelar' })).toBeEnabled();
    } else {
      fireEvent.click(screen.getByRole('button', { name: pt['inclinometer.apply'] }));
      expect(apply).toHaveBeenCalledWith(40);
    }
  });
  it('follows the test when its preset changes and keeps a manual choice otherwise', () => {
    const { rerender } = render(<Inclinometer preset={sensorPreset('lunge')} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent(/Inclinação\s*· Em pé/);
    rerender(<Inclinometer preset={sensorPreset('cervical_rotation')} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent('Rotação');
    // A test with several ways of measuring decides nothing: the type in use stays.
    rerender(<Inclinometer preset={sensorPreset('shoulder_er')} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent('Rotação');
    rerender(<Inclinometer preset={sensorPreset('hip_ir')} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent(/Inclinação\s*· Em pé/);
    // The examiner changes it by hand: a test with the same preset must not undo that.
    fireEvent.click(screen.getByRole('button', { name: pt['inclinometer.settings'] }));
    fireEvent.click(screen.getByRole('button', { name: 'Deitado' }));
    fireEvent.click(screen.getByRole('button', { name: pt['inclinometer.settings_done'] }));
    rerender(<Inclinometer preset={sensorPreset('lunge')} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent(/Inclinação\s*· Deitado/);
    // No test chosen decides nothing.
    rerender(<Inclinometer preset={null} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent('Inclinação');
  });
  it('resets the method when the examiner picks another test, or applies that test\'s preset', () => {
    const { rerender } = render(<Inclinometer preset={sensorPreset('cervical_rotation')} resetKey={0} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent('Rotação');
    // Another test without a preset: back to the default instead of inheriting rotation.
    rerender(<Inclinometer preset={sensorPreset('shoulder_er')} resetKey={1} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent(/Inclinação\s*· Em pé/);
    // Manual settings for this test...
    fireEvent.click(screen.getByRole('button', { name: pt['inclinometer.settings'] }));
    fireEvent.click(screen.getByRole('button', { name: 'Deitado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lateral' }));
    fireEvent.click(screen.getByRole('button', { name: pt['inclinometer.settings_done'] }));
    expect(screen.getByTestId('mode-summary')).toHaveTextContent(/Inclinação\s*· Deitado · Lateral/);
    // ...survive the automatic advance after a capture (same pick count)...
    rerender(<Inclinometer preset={sensorPreset('shoulder_ir')} resetKey={1} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent(/Inclinação\s*· Deitado · Lateral/);
    // ...and are dropped when the examiner picks another test, including one of the three preset tests.
    rerender(<Inclinometer preset={sensorPreset('hip_ir')} resetKey={2} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent(/Inclinação\s*· Em pé$/);
    rerender(<Inclinometer preset={sensorPreset('cervical_rotation')} resetKey={3} />);
    expect(screen.getByTestId('mode-summary')).toHaveTextContent('Rotação');
  });
  it('shows no sensor error before the examiner tries to activate', () => {
    render(<Inclinometer />);
    expect(screen.queryByText(pt['inclinometer.unavailable'])).toBeNull();
    expect(screen.getByRole('button', { name: pt['inclinometer.activate'] })).toBeEnabled();
  });
  it('names the test in one selector with full names and keeps the explanation out of the panel', () => {
    const onChange = vi.fn();
    const state = labelTest(emptyComparison(), 'hip_ir');
    render(<ComparisonPanel state={state} onChange={onChange} onRemove={() => {}} justSaved={null} storageFailed={false} />);
    const select = screen.getByTestId('test-select') as HTMLSelectElement;
    expect(select.selectedOptions[0].textContent).toBe('Rotação interna de quadril');
    expect(screen.queryByText('RI Qdr')).toBeNull();
    expect(screen.queryByText(pt['inclinometer.compare_notice'])).toBeNull();
    fireEvent.change(select, { target: { value: 'lunge' } });
    expect(onChange).toHaveBeenLastCalledWith(labelTest(state, 'lunge'));
    fireEvent.change(select, { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith(labelTest(state));
  });
});
