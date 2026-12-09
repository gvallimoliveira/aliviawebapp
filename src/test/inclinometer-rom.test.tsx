import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import RomTable from '@/components/assessment/RomTable';
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (s: string) => s }) }));
vi.mock('@/components/inclinometer/InclinometerDialog', () => ({ default: ({ open, onApply, onOpenChange }: any) => open ? <div><button onClick={() => onApply(38)}>apply 38</button><button onClick={() => onOpenChange(false)}>close tool</button></div> : null }));
afterEach(cleanup);
const original = [{ joint: 'Lunge', leftValue: '', rightValue: '12 cm' }, { joint: 'Ombro', leftValue: '140°', rightValue: '160°' }];
function Harness() { const [rows, setRows] = useState(original); return <RomTable value={rows} onChange={setRows} disableImport />; }
describe('ROM inclinometer insertion', () => {
  it('inserts only into the selected field, keeping all other prefilled data', () => {
    render(<Harness />);
    fireEvent.click(screen.getAllByRole('button', { name: 'inclinometer.measure — Esquerda Lunge' })[0]);
    fireEvent.click(screen.getByText('apply 38'));
    const inputs = screen.getAllByRole('textbox');
    expect(inputs.map((i: any) => i.value)).toEqual(['Lunge', '38°', '12 cm', 'Lunge', '38°', '12 cm', 'Ombro', '140°', '160°', 'Ombro', '140°', '160°']);
  });
  it('closing measurement without applying preserves the existing values', () => {
    const change = vi.fn(); render(<RomTable value={original} onChange={change} disableImport />);
    fireEvent.click(screen.getAllByRole('button', { name: 'inclinometer.measure — Direita Lunge' })[0]);
    fireEvent.click(screen.getByText('close tool')); expect(change).not.toHaveBeenCalled();
  });
  it('requires confirmation before replacing an existing value', () => {
    const change = vi.fn(); render(<RomTable value={original} onChange={change} disableImport />);
    fireEvent.click(screen.getAllByRole('button', { name: 'inclinometer.measure — Direita Lunge' })[0]);
    fireEvent.click(screen.getByText('apply 38')); expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('inclinometer.replace'));
    expect(change).toHaveBeenCalledWith([{ ...original[0], rightValue: '38°' }, original[1]]);
  });
  it('rejects a stale target after data changes while the tool is open', () => {
    const change = vi.fn(); const { rerender } = render(<RomTable value={original} onChange={change} disableImport />);
    fireEvent.click(screen.getAllByRole('button', { name: 'inclinometer.measure — Esquerda Lunge' })[0]);
    rerender(<RomTable value={[{ ...original[0], joint: 'Outro movimento' }, original[1]]} onChange={change} disableImport />);
    fireEvent.click(screen.getByText('apply 38')); expect(change).not.toHaveBeenCalled();
  });
  it('inserts KEPT into the single field without assigning a side', () => {
    const change = vi.fn();
    const kept = { joint: 'Déficit de extensão de joelho (KEPT)', leftValue: '', rightValue: '', singleValue: '' };
    render(<RomTable value={[kept]} onChange={change} disableImport />);
    fireEvent.click(screen.getAllByRole('button', { name: 'inclinometer.measure — Medida única Déficit de extensão de joelho (KEPT)' })[0]);
    fireEvent.click(screen.getByText('apply 38'));
    expect(change).toHaveBeenCalledWith([{ ...kept, singleValue: '38°' }]);
  });
});
