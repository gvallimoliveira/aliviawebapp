import { normalizeMovementKey } from '@/lib/movementNormalize';
import { isSingleMeasurement, isTestLabel, type ComparisonState, type TestLabel } from './comparisonTests';
import type { TemporaryMeasurement } from './temporaryMeasurements';

// Bridge from the public tool to the ROM table of whichever patient the professional opens next.
// It carries angles only (never a patient), is bound to the signed-in user and expires, so a
// forgotten package cannot reach another account or a later working day.
export type PendingRow = { label?: TestLabel; left?: number; right?: number; single?: number };
// `shared` marks a package that also exists in the account's cross-device slot (sent from or received by this browser).
export type PendingImport = { userId: string; savedAt: number; rows: PendingRow[]; shared?: boolean };
export type RomLikeRow = { joint: string; leftValue: string; rightValue: string; singleValue?: string };

export const PENDING_IMPORT_KEY = 'alivia:inclinometer:pending-import:v1';
export const PENDING_CONSUMED_KEY = 'alivia:inclinometer:pending-consumed:v1';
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
const validLabel = isTestLabel;

// One row per measured test; an unmeasured side stays empty instead of becoming 0°. KEPT stays bilateral and single.
export function rowsFromComparison(state: ComparisonState): PendingRow[] {
  return state.tests.filter(test => test.left != null || test.right != null || (test.single != null && isSingleMeasurement(test.label))).slice(0, MAX_PENDING_ROWS).map(test => ({
    ...(test.label ? { label: test.label } : {}),
    ...(test.left ? { left: test.left.degrees } : {}),
    ...(test.right ? { right: test.right.degrees } : {}),
    ...(test.single && isSingleMeasurement(test.label) ? { single: test.single.degrees } : {}),
  }));
}
// Free measurements have no test name and are never paired by guess: each one with a side becomes its
// own row, oldest first; one without a side cannot be placed in a left/right table and is left out.
export function rowsFromMeasurements(rows: TemporaryMeasurement[]): PendingRow[] {
  return rows.filter(row => row.side === 'left' || row.side === 'right').slice(0, MAX_PENDING_ROWS).reverse()
    .map(row => row.side === 'left' ? { left: row.degrees } : { right: row.degrees });
}

export function savePending(storage: Pick<Storage, 'setItem'>, userId: string, rows: PendingRow[], now: number, shared = false): boolean {
  if (!userId || rows.length === 0) return false;
  try {
    const value: PendingImport = { userId, savedAt: now, rows: rows.slice(0, MAX_PENDING_ROWS), ...(shared ? { shared: true } : {}) };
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
      const label = validLabel(row.label) ? row.label : undefined;
      const single = isSingleMeasurement(label) && validDegrees(row.single) ? row.single : undefined;
      if (left == null && right == null && single == null) continue;
      rows.push({ ...(label ? { label } : {}), ...(left != null ? { left } : {}), ...(right != null ? { right } : {}), ...(single != null ? { single } : {}) });
    }
    if (rows.length === 0) { clearPending(storage); return null; }
    return { userId: value.userId, savedAt: value.savedAt, rows, ...(value.shared === true ? { shared: true } : {}) };
  } catch { clearPending(storage); return null; }
}

// A package applied or discarded here is remembered by its send time, so a copy still sitting in the
// account's cross-device slot (the removal failed or is late) is never offered a second time.
export function markConsumed(storage: Pick<Storage, 'setItem'>, savedAt: number): void {
  try { storage.setItem(PENDING_CONSUMED_KEY, String(savedAt)); } catch { /* storage blocked */ }
}
const consumedAt = (storage: Pick<Storage, 'getItem'>): number => {
  try { const v = Number(storage.getItem(PENDING_CONSUMED_KEY)); return Number.isFinite(v) ? v : 0; } catch { return 0; }
};
// Reconciles this browser with the account's cross-device slot (`remote`, null when the slot is empty):
// a newer package sent from another device is adopted; a shared package already used elsewhere is
// dropped; a package that never left this browser (send failed offline) is kept. Returns true on change.
export function adoptRemote(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, userId: string, remote: { rows: unknown; savedAt: number } | null, now: number): boolean {
  if (!userId) return false;
  const local = readPending(storage, userId, now);
  if (remote == null) {
    if (local?.shared) { clearPending(storage); return true; }
    return false;
  }
  if (!Number.isFinite(remote.savedAt) || !Array.isArray(remote.rows)) return false;
  const savedAt = Math.min(remote.savedAt, now);
  if (savedAt <= consumedAt(storage) || now - savedAt > PENDING_IMPORT_TTL_MS) return false;
  if (local && local.savedAt >= savedAt) return false;
  // Written through the same validation as a local send: readPending drops malformed rows.
  const probe = { getItem: () => JSON.stringify({ userId, savedAt, rows: remote.rows }), removeItem: () => undefined };
  const valid = readPending(probe, userId, now);
  return valid ? savePending(storage, userId, valid.rows, savedAt, true) : false;
}

// Adds the measurements without ever replacing something already typed: a row of the same movement
// receives the value only where its cell is empty; otherwise the first blank row is used or a new one is added.
export function mergePendingIntoRom<T extends RomLikeRow>(rows: T[], incoming: Array<{ joint: string; left?: number; right?: number; single?: number }>): RomLikeRow[] {
  const text = (v: unknown) => typeof v === 'string' ? v : '';
  const next: RomLikeRow[] = rows.map(row => ({ ...row, joint: text(row.joint), leftValue: text(row.leftValue), rightValue: text(row.rightValue), ...(row.singleValue !== undefined ? { singleValue: text(row.singleValue) } : {}) }));
  for (const item of incoming) {
    const key = normalizeMovementKey(item.joint);
    if (item.single != null) {
      const singleValue = `${item.single}°`;
      const same = key ? next.findIndex(row => normalizeMovementKey(row.joint) === key && row.singleValue !== undefined && !row.singleValue.trim()) : -1;
      if (same >= 0) { next[same] = { ...next[same], singleValue }; continue; }
      const row: RomLikeRow = { joint: item.joint, leftValue: '', rightValue: '', singleValue };
      const blank = next.findIndex(r => !r.joint.trim() && !r.leftValue.trim() && !r.rightValue.trim() && !r.singleValue?.trim());
      if (blank >= 0) next[blank] = row; else next.push(row);
      continue;
    }
    const left = item.left != null ? `${item.left}°` : '';
    const right = item.right != null ? `${item.right}°` : '';
    if (!left && !right) continue;
    const same = key ? next.findIndex(row => row.singleValue === undefined && normalizeMovementKey(row.joint) === key && (!left || !row.leftValue.trim()) && (!right || !row.rightValue.trim())) : -1;
    if (same >= 0) {
      next[same] = { ...next[same], leftValue: left || next[same].leftValue, rightValue: right || next[same].rightValue };
      continue;
    }
    const row: RomLikeRow = { joint: item.joint, leftValue: left, rightValue: right };
    const blank = next.findIndex(r => r.singleValue === undefined && !r.joint.trim() && !r.leftValue.trim() && !r.rightValue.trim());
    if (blank >= 0) next[blank] = row; else next.push(row);
  }
  return next;
}
