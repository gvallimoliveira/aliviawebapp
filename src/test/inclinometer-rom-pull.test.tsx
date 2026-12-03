import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import RomTable from '@/components/assessment/RomTable';
import { PENDING_IMPORT_KEY, savePending } from '@/components/inclinometer/pendingImport';
import { resetRemoteSync } from '@/components/inclinometer/pendingImportRemote';

const { getSession, from } = vi.hoisted(() => ({ getSession: vi.fn(), from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession }, from, functions: { invoke: vi.fn() } } }));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (s: string) => s }) }));
vi.mock('@/components/inclinometer/InclinometerDialog', () => ({ default: () => null }));

const original = [{ joint: 'Ombro', leftValue: '140°', rightValue: '160°' }, { joint: '', leftValue: '', rightValue: '' }];
function Harness(props: { demo?: boolean }) { const [rows, setRows] = useState(original); return <RomTable value={rows} onChange={setRows} disableImport disableInclinometerImport={props.demo} />; }
const values = () => screen.getAllByRole('textbox', { hidden: true }).map((i: any) => i.value);
beforeEach(() => { resetRemoteSync(); from.mockReset(); from.mockImplementation(() => { throw new Error('offline'); }); window.localStorage.clear(); getSession.mockReset(); getSession.mockResolvedValue({ data: { session: { user: { id: 'user-a' } } } }); });
afterEach(cleanup);

describe('pulling inclinometer measurements into the ROM table', () => {
  it('fills the table after review, keeps existing rows and consumes the package', async () => {
    savePending(window.localStorage, 'user-a', [{ label: 'hip_ir', left: 38, right: 44 }], Date.now());
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'inclinometer.pull_button' }));
    expect(values().slice(0, 3)).toEqual(['Ombro', '140°', '160°']);
    fireEvent.click(screen.getByRole('button', { name: 'inclinometer.pull_apply' }));
    // mobile and desktop layouts both render each row
    expect(values()).toEqual(['Ombro', '140°', '160°', 'Ombro', '140°', '160°', 'inclinometer.test_full_hip_ir', '38°', '44°', 'inclinometer.test_full_hip_ir', '38°', '44°']);
    expect(window.localStorage.getItem(PENDING_IMPORT_KEY)).toBeNull();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'inclinometer.pull_button' })).toBeNull());
  });
  it('discarding removes the package without touching the table', async () => {
    savePending(window.localStorage, 'user-a', [{ left: 20 }], Date.now());
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'inclinometer.pull_button' }));
    fireEvent.click(screen.getByRole('button', { name: 'inclinometer.pull_discard' }));
    expect(window.localStorage.getItem(PENDING_IMPORT_KEY)).toBeNull();
    expect(values().slice(0, 6)).toEqual(['Ombro', '140°', '160°', 'Ombro', '140°', '160°']);
    expect(values()).toHaveLength(12);
  });
  it("does not offer another account's measurements and leaves them stored", async () => {
    savePending(window.localStorage, 'user-b', [{ left: 20 }], Date.now());
    render(<Harness />);
    await waitFor(() => expect(getSession).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'inclinometer.pull_button' })).toBeNull();
    expect(window.localStorage.getItem(PENDING_IMPORT_KEY)).not.toBeNull();
  });
  it('never offers or consumes them on a demo screen or a read-only table', async () => {
    savePending(window.localStorage, 'user-a', [{ left: 20 }], Date.now());
    render(<Harness demo />);
    render(<RomTable value={original} readOnly />);
    await Promise.resolve();
    expect(getSession).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'inclinometer.pull_button' })).toBeNull();
    expect(window.localStorage.getItem(PENDING_IMPORT_KEY)).not.toBeNull();
  });
  it('offers measurements sent from another device to a table that is already open, and frees the shared copy when applied', async () => {
    const remove = vi.fn(() => ({ eq: () => Promise.resolve({ error: null }) }));
    from.mockImplementation(() => ({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { rows: [{ label: 'lunge', left: 38, right: 41 }], saved_at: new Date(Date.now() - 3000).toISOString() }, error: null }) }) }),
      delete: remove,
    }));
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'inclinometer.pull_button' }));
    fireEvent.click(screen.getByRole('button', { name: 'inclinometer.pull_apply' }));
    expect(values().slice(-3)).toEqual(['fLunge', '38°', '41°'].map((v, k) => k === 0 ? values().slice(-3)[0] : v));
    expect(values().slice(0, 3)).toEqual(['Ombro', '140°', '160°']);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(PENDING_IMPORT_KEY)).toBeNull();
  });
});
