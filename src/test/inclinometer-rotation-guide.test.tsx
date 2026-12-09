import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Inclinometer from '@/components/inclinometer/Inclinometer';
import InclinometerDialog from '@/components/inclinometer/InclinometerDialog';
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
    if (entry === 'public') render(<Inclinometer continuous onCapture={capture} />);
    else render(<InclinometerDialog open onOpenChange={() => {}} targetLabel={entry} onApply={apply} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rotação' }));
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
});
