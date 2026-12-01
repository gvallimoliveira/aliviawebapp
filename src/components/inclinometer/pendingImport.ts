import { normalizeMovementKey } from '@/lib/movementNormalize';
import { TEST_LABELS, type ComparisonState, type TestLabel } from './comparisonTests';
import type { TemporaryMeasurement } from './temporaryMeasurements';

// Bridge from the public tool to the ROM table of whichever patient the professional opens next.
// It carries angles only (never a patient), is bound to the signed-in user and expires, so a
// forgotten package cannot reach another account or a later working day.
export type PendingRow = { label?: TestLabel; left?: number; right?: number };
export type PendingImport = { userId: string; savedAt: number; rows: PendingRow[] };
export type RomLikeRow = { joint: string; leftValue: string; rightValue: string };

export const PENDING_IMPORT_KEY = 'alivia:inclinometer:pending-import:v1';
export const PENDING_IMPORT_EVENT = 'alivia:inclinometer:pending-import';
export const PENDING_IMPORT_TTL_MS = 12 * 60 * 60 * 1000;
export const MAX_PENDING_ROWS = 4;
// After sending, the dashboard opens on the patient list of the active practice context (clinic or
// solo); the dashboard resolves the tab itself, because the context may be chosen only after landing.
export const PATIENT_LIST_PATH = '/dashboard?goto=patients';
// A record opened shortly after a send goes straight to its mobility table. Later the package is still
// offered there, but opening a record no longer moves the page.
export const ROM_GUIDE_WINDOW_MS = 30 * 60 * 1000;
export const shouldGuideToRom = (pending: Pick<PendingImport, 'savedAt'> | null | undefined, now: number): boolean =>
  pending != null && now - pending.savedAt >= -60_000 && now - pending.savedAt <= ROM_GUIDE_WINDOW_MS;

const validDegrees = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 180;
const validLabel = (v: unknown): v is TestLabel => v === 'cervical_tilt' || (TEST_LABELS as readonly unknown[]).includes(v);

// One row per test that has at least one side; an unmeasured side stays empty instead of becoming 0°.
export function rowsFromComparison(state: ComparisonState): PendingRow[] {
  return state.tests.filter(test => test.left != null || test.right != null).slice(0, MAX_PENDING_ROWS).map(test => ({
    ...(test.label ? { label: test.label } : {}),
    ...(test.left ? { left: test.left.degrees } : {}),
    ...(test.right ? { right: test.right.degrees } : {}),
  }));
}
// Free measurements have no test name and are never paired by guess: each one with a side becomes its
// own row, oldest first; one without a side cannot be placed in a left/right table and is left out.
export function rowsFromMeasurements(rows: TemporaryMeasurement[]): PendingRow[] {
  return rows.filter(row => row.side === 'left' || row.side === 'right').slice(0, MAX_PENDING_ROWS).reverse()
    .map(row => row.side === 'left' ? { left: row.degrees } : { right: row.degrees });
}

export function savePending(storage: Pick<Storage, 'setItem'>, userId: string, rows: PendingRow[], now: number): boolean {
  if (!userId || rows.length === 0) return false;
  try {
    const value: PendingImport = { userId, savedAt: now, rows: rows.slice(0, MAX_PENDING_ROWS) };
    storage.setItem(PENDING_IMPORT_KEY, JSON.stringify(value));
    return true;
  } catch { return false; }
}
export function clearPending(storage: Pick<Storage, 'removeItem'>): void {
  try { storage.removeItem(PENDING_IMPORT_KEY); } catch { /* storage blocked: nothing to clear */ }
}
// Returns the package only for the user who sent it and only inside the validity window. An expired or
// malformed package is removed; another user's package is left for its owner and simply not shown.
export function readPending(storage: Pick<Storage, 'getItem' | 'removeItem'>, userId: string | null | undefined, now: number): PendingImport | null {
  try {
    const raw = storage.getItem(PENDING_IMPORT_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    const wellFormed = value != null && typeof value === 'object' && typeof value.userId === 'string' && value.userId &&
      typeof value.savedAt === 'number' && Number.isFinite(value.savedAt) && Array.isArray(value.rows);
    if (!wellFormed || now - value.savedAt > PENDING_IMPORT_TTL_MS || value.savedAt - now > 60_000) { clearPending(storage); return null; }
    if (!userId || value.userId !== userId) return null;
    const rows: PendingRow[] = [];
    for (const row of value.rows.slice(0, MAX_PENDING_ROWS)) {
      if (row == null || typeof row !== 'object') continue;
      const left = validDegrees(row.left) ? row.left : undefined;
      const right = validDegrees(row.right) ? row.right : undefined;
      if (left == null && right == null) continue;
      rows.push({ ...(validLabel(row.label) ? { label: row.label } : {}), ...(left != null ? { left } : {}), ...(right != null ? { right } : {}) });
    }
    if (rows.length === 0) { clearPending(storage); return null; }
    return { userId: value.userId, savedAt: value.savedAt, rows };
  } catch { clearPending(storage); return null; }
}

// Adds the measurements without ever replacing something already typed: a row of the same movement
// receives the value only where its cell is empty; otherwise the first blank row is used or a new one is added.
export function mergePendingIntoRom<T extends RomLikeRow>(rows: T[], incoming: Array<{ joint: string; left?: number; right?: number }>): RomLikeRow[] {
  const text = (v: unknown) => typeof v === 'string' ? v : '';
  const next: RomLikeRow[] = rows.map(row => ({ ...row, joint: text(row.joint), leftValue: text(row.leftValue), rightValue: text(row.rightValue) }));
  for (const item of incoming) {
    const left = item.left != null ? `${item.left}°` : '';
    const right = item.right != null ? `${item.right}°` : '';
    if (!left && !right) continue;
    const key = normalizeMovementKey(item.joint);
    const same = key ? next.findIndex(row => normalizeMovementKey(row.joint) === key && (!left || !row.leftValue.trim()) && (!right || !row.rightValue.trim())) : -1;
    if (same >= 0) {
      next[same] = { ...next[same], leftValue: left || next[same].leftValue, rightValue: right || next[same].rightValue };
      continue;
    }
    const row: RomLikeRow = { joint: item.joint, leftValue: left, rightValue: right };
    const blank = next.findIndex(r => !r.joint.trim() && !r.leftValue.trim() && !r.rightValue.trim());
    if (blank >= 0) next[blank] = row; else next.push(row);
  }
  return next;
}
