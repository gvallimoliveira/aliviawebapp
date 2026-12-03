import { describe, expect, it } from 'vitest';
import { clearPending, mergePendingIntoRom, PENDING_IMPORT_KEY, PENDING_IMPORT_TTL_MS, readPending, ROM_GUIDE_WINDOW_MS, shouldGuideToRom, rowsFromComparison, rowsFromMeasurements, savePending } from '@/components/inclinometer/pendingImport';
import type { ComparisonState, SideCapture } from '@/components/inclinometer/comparisonTests';

const memory = () => { const data = new Map<string, string>(); return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } }; };
const cap = (degrees: number): SideCapture => ({ degrees, mode: 'inclination', edge: 'long', reference: 'vertical', at: 1000 });
const NOW = 1_800_000_000_000;

describe('inclinometer measurements sent to the patient record', () => {
  it('sends one row per measured test and leaves an unmeasured side empty', () => {
    const state: ComparisonState = { enabled: true, active: 0, side: 'left', tests: [
      { id: 1, label: 'lunge', left: cap(38), right: cap(44) }, { id: 2, label: 'hip_ir', right: cap(30) }, { id: 3 }] };
    expect(rowsFromComparison(state)).toEqual([{ label: 'lunge', left: 38, right: 44 }, { label: 'hip_ir', right: 30 }]);
  });
  it('sends free measurements only when a side was marked, oldest first', () => {
    const base = { mode: 'inclination' as const, edge: 'long' as const };
    expect(rowsFromMeasurements([{ ...base, degrees: 20, at: 3, side: 'right' }, { ...base, degrees: 15, at: 2 }, { ...base, degrees: 10, at: 1, side: 'left' }]))
      .toEqual([{ left: 10 }, { right: 20 }]);
  });
  it('is available only to the user who sent it', () => {
    const storage = memory();
    expect(savePending(storage, 'user-a', [{ label: 'lunge', left: 38 }], NOW)).toBe(true);
    expect(readPending(storage, 'user-b', NOW)).toBeNull();
    expect(readPending(storage, null, NOW)).toBeNull();
    expect(readPending(storage, 'user-a', NOW)?.rows).toEqual([{ label: 'lunge', left: 38 }]);
  });
  it('expires after 12 hours and is removed', () => {
    const storage = memory();
    savePending(storage, 'user-a', [{ left: 38 }], NOW);
    expect(readPending(storage, 'user-a', NOW + PENDING_IMPORT_TTL_MS)).not.toBeNull();
    expect(readPending(storage, 'user-a', NOW + PENDING_IMPORT_TTL_MS + 1)).toBeNull();
    expect(storage.getItem(PENDING_IMPORT_KEY)).toBeNull();
  });
  it('refuses an empty send and drops malformed content', () => {
    const storage = memory();
    expect(savePending(storage, 'user-a', [], NOW)).toBe(false);
    expect(savePending(storage, '', [{ left: 1 }], NOW)).toBe(false);
    storage.setItem(PENDING_IMPORT_KEY, JSON.stringify({ userId: 'user-a', savedAt: NOW, rows: [{ label: 'bogus', left: 999 }, { left: 'x' }] }));
    expect(readPending(storage, 'user-a', NOW)).toBeNull();
    storage.setItem(PENDING_IMPORT_KEY, '{broken');
    expect(readPending(storage, 'user-a', NOW)).toBeNull();
    expect(storage.getItem(PENDING_IMPORT_KEY)).toBeNull();
    clearPending(storage);
  });
  it('never replaces a value already filled in', () => {
    const rows = [{ joint: 'Rot int quadril', leftValue: '35°', rightValue: '' }, { joint: 'Ombro', leftValue: '140°', rightValue: '160°' }, { joint: '', leftValue: '', rightValue: '' }];
    const merged = mergePendingIntoRom(rows, [
      { joint: 'Rotação interna de quadril', right: 30 },            // same movement, empty cell: filled
      { joint: 'Rotação interna de quadril', left: 20, right: 25 },  // left is taken: goes to the blank row
      { joint: '', left: 12 },                                        // unnamed: new row
    ]);
    expect(merged).toEqual([
      { joint: 'Rot int quadril', leftValue: '35°', rightValue: '30°' },
      { joint: 'Ombro', leftValue: '140°', rightValue: '160°' },
      { joint: 'Rotação interna de quadril', leftValue: '20°', rightValue: '25°' },
      { joint: '', leftValue: '12°', rightValue: '' },
    ]);
    expect(rows[0].rightValue).toBe('');
  });
  it('opens a record on the mobility table only within 30 minutes of the send', () => {
    expect(shouldGuideToRom({ savedAt: NOW }, NOW + 1000)).toBe(true);
    expect(shouldGuideToRom({ savedAt: NOW }, NOW + ROM_GUIDE_WINDOW_MS)).toBe(true);
    expect(shouldGuideToRom({ savedAt: NOW }, NOW + ROM_GUIDE_WINDOW_MS + 1)).toBe(false);
    expect(shouldGuideToRom(null, NOW)).toBe(false);
  });
});

describe('measurements sent from another device of the same account', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
  const T = 1_800_000_000_000;
  it('reach a browser that never sent anything, e.g. the tablet with the assessment open', async () => {
    const { adoptRemote } = await import('@/components/inclinometer/pendingImport');
    const tablet = mem();
    expect(adoptRemote(tablet, 'user-a', { rows: [{ label: 'lunge', left: 38, right: 41 }], savedAt: T }, T + 5000)).toBe(true);
    expect(readPending(tablet, 'user-a', T + 5000)).toEqual({ userId: 'user-a', savedAt: T, rows: [{ label: 'lunge', left: 38, right: 41 }], shared: true });
    expect(readPending(tablet, 'user-b', T + 5000)).toBeNull();
  });
  it('are not offered again after being applied or discarded, even if the shared copy lingers', async () => {
    const { adoptRemote, markConsumed } = await import('@/components/inclinometer/pendingImport');
    const tablet = mem();
    adoptRemote(tablet, 'user-a', { rows: [{ left: 20 }], savedAt: T }, T);
    markConsumed(tablet, T); clearPending(tablet);
    expect(adoptRemote(tablet, 'user-a', { rows: [{ left: 20 }], savedAt: T }, T + 9000)).toBe(false);
    expect(readPending(tablet, 'user-a', T + 9000)).toBeNull();
    // a later send is a new package
    expect(adoptRemote(tablet, 'user-a', { rows: [{ right: 25 }], savedAt: T + 60_000 }, T + 61_000)).toBe(true);
  });
  it('leave the phone once used elsewhere, but a package that never left the phone stays', async () => {
    const { adoptRemote } = await import('@/components/inclinometer/pendingImport');
    const phone = mem();
    savePending(phone, 'user-a', [{ left: 30 }], T, true);
    expect(adoptRemote(phone, 'user-a', null, T + 1000)).toBe(true);
    expect(readPending(phone, 'user-a', T + 1000)).toBeNull();
    savePending(phone, 'user-a', [{ left: 30 }], T);
    expect(adoptRemote(phone, 'user-a', null, T + 1000)).toBe(false);
    expect(readPending(phone, 'user-a', T + 1000)).not.toBeNull();
  });
  it('ignore expired or malformed shared packages and never replace a newer local one', async () => {
    const { adoptRemote } = await import('@/components/inclinometer/pendingImport');
    const s = mem();
    expect(adoptRemote(s, 'user-a', { rows: [{ left: 20 }], savedAt: T }, T + PENDING_IMPORT_TTL_MS + 1)).toBe(false);
    expect(adoptRemote(s, 'user-a', { rows: [{ left: 999 }, 'x'], savedAt: T }, T)).toBe(false);
    savePending(s, 'user-a', [{ left: 44 }], T + 5000);
    expect(adoptRemote(s, 'user-a', { rows: [{ left: 20 }], savedAt: T }, T + 6000)).toBe(false);
    expect(readPending(s, 'user-a', T + 6000)?.rows).toEqual([{ left: 44 }]);
  });
});
