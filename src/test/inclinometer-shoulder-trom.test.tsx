import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ComparisonPanel from '@/components/inclinometer/ComparisonPanel';
import { addShoulderComplement, addTest, emptyComparison, labelTest, recordSide, selectSide, shoulderComplement, shoulderTrom, type ComparisonState, type SideCapture } from '@/components/inclinometer/comparisonTests';
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
afterEach(cleanup);
const cap = (degrees: number, extra: Partial<SideCapture> = {}): SideCapture => ({ degrees, mode: 'inclination', edge: 'long', reference: 'vertical', at: 1700000000000, ...extra });
const complete = (difference: number) => [{ id: 1, label: 'shoulder_er' as const, left: cap(90), right: cap(90) }, { id: 2, label: 'shoulder_ir' as const, left: cap(70), right: cap(70 - difference) }];
function Panel({ initial = emptyComparison() }: { initial?: ComparisonState }) {
  const [state, setState] = useState(initial);
  return <ComparisonPanel state={state} onChange={setState} onRemove={() => {}} justSaved={null} storageFailed={false} />;
}
describe('shoulder complementary test and TROM', () => {
  it.each(['shoulder_er', 'shoulder_ir'] as const)('offers and inserts complement of %s without moving the examiner', label => {
    const state = selectSide(labelTest(emptyComparison(), label), 'right');
    const partner = label === 'shoulder_er' ? 'shoulder_ir' : 'shoulder_er';
    expect(shoulderComplement(state)).toBe(partner);
    const paired = addShoulderComplement(state);
    expect(paired).toMatchObject({ active: 0, side: 'right', tests: [{ label }, { label: partner }] });
    expect(paired.tests[0]).toEqual(state.tests[0]);
    const first = recordSide(paired, cap(90));
    expect(first).toMatchObject({ active: 1, side: 'right' });
    expect(recordSide(first, cap(70))).toMatchObject({ active: 0, side: 'left' });
  });
  it('does not offer existing partners, full queues or hip rotations', () => {
    const paired = addShoulderComplement(labelTest(emptyComparison(), 'shoulder_er'));
    expect(shoulderComplement(paired)).toBeNull();
    expect(addShoulderComplement(paired)).toBe(paired);
    const full = labelTest(addTest(addTest(addTest(emptyComparison()))), 'shoulder_er');
    expect(shoulderComplement(full)).toBeNull();
    expect(shoulderComplement(labelTest(emptyComparison(), 'hip_ir'))).toBeNull();
  });
  it('preserves previously recorded values when adding the partner', () => {
    const state = recordSide(labelTest(emptyComparison(), 'shoulder_er'), cap(90));
    expect(addShoulderComplement(state)).toMatchObject({ active: 0, side: 'right', tests: [{ left: cap(90) }, { label: 'shoulder_ir' }] });
  });
  it('waits for four measurements and does not pair duplicate tests', () => {
    const tests = complete(5);
    expect(shoulderTrom([{ ...tests[0], right: undefined }, tests[1]])).toBeNull();
    expect(shoulderTrom([tests[0]])).toBeNull();
    expect(shoulderTrom([...tests, { ...tests[0], id: 3 }])).toBeNull();
  });
  it.each([[0, 'desired'], [5, 'desired'], [6, 'reference'], [10, 'reference'], [11, 'above']] as const)('sums individual arcs and classifies a %s° difference as %s', (difference, band) => {
    expect(shoulderTrom(complete(difference))).toEqual({ comparable: true, left: 160, right: 160 - difference, difference, band });
  });
  it.each([{ mode: 'rotation', reference: 'zero' }, { edge: 'short' }, { reference: 'zero' }] as Partial<SideCapture>[])('refuses incompatible methods %j', extra => {
    const tests = complete(5);
    tests[1].right = cap(65, extra);
    expect(shoulderTrom(tests)).toEqual({ comparable: false });
  });
  it('allows zero values and rounds floating point arithmetic', () => {
    const tests = complete(5);
    tests[0].left = cap(0); tests[1].left = cap(0);
    expect(shoulderTrom(tests)).toMatchObject({ comparable: true, left: 0 });
    tests[0].left = cap(80.1); tests[1].left = cap(70.2);
    expect(shoulderTrom(tests)).toMatchObject({ left: 150.3, difference: 4.7 });
  });
  it('asks on selection and acceptance keeps the selected movement and adds the partner', () => {
    render(<Panel />);
    fireEvent.change(screen.getByTestId('test-select'), { target: { value: 'shoulder_er' } });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'inclinometer.shoulder_pair_confirm' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByTestId('test-select')).toHaveValue('shoulder_er');
    expect(screen.getByRole('button', { name: /inclinometer.compare_test 2/ })).toHaveAccessibleName('inclinometer.compare_test 2 · inclinometer.test_full_shoulder_ir');
    expect(screen.queryByTestId('shoulder-trom')).toBeNull();
  });
  it('declining leaves the single test and never shows a TROM', () => {
    render(<Panel />);
    fireEvent.change(screen.getByTestId('test-select'), { target: { value: 'shoulder_ir' } });
    fireEvent.click(screen.getByRole('button', { name: 'inclinometer.shoulder_pair_decline' }));
    expect(screen.queryByRole('button', { name: /inclinometer.compare_test 2/ })).toBeNull();
    expect(screen.queryByTestId('shoulder-trom')).toBeNull();
  });
  it('shows total arcs while retaining individual side values', () => {
    render(<Panel initial={{ ...emptyComparison(), tests: complete(5) }} />);
    expect(screen.getByTestId('compare-left')).toHaveTextContent('90');
    expect(screen.getByTestId('compare-right')).toHaveTextContent('90');
    expect(screen.getByTestId('shoulder-trom')).toHaveTextContent('160°');
    expect(screen.getByTestId('shoulder-trom')).toHaveTextContent('155°');
    expect(screen.getByTestId('shoulder-trom')).toHaveTextContent('inclinometer.trom_desired');
  });
});
