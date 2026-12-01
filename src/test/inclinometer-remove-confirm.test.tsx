import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ComparisonPanel from '@/components/inclinometer/ComparisonPanel';
import { addTest, emptyComparison } from '@/components/inclinometer/comparisonTests';

vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (s: string) => s }) }));
afterEach(cleanup);

const setup = () => {
  const onRemove = vi.fn();
  render(<ComparisonPanel state={addTest(emptyComparison())} onChange={vi.fn()} onRemove={onRemove} justSaved={null} storageFailed={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'inclinometer.compare_clear' }));
  return onRemove;
};

describe('deleting a comparison test', () => {
  it('asks first and keeps the test when cancelled', () => {
    const onRemove = setup();
    expect(onRemove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'inclinometer.cancel' }));
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
  it('deletes only after the confirmation', () => {
    const onRemove = setup();
    fireEvent.click(screen.getByRole('button', { name: 'inclinometer.compare_remove_confirm' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
