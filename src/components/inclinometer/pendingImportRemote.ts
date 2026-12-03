import { supabase } from '@/integrations/supabase/client';
import { adoptRemote, type PendingRow } from './pendingImport';

// Cross-device slot of the package: one row per account holding angles and test names only, never a
// patient. It lets a phone's measurements reach an assessment already open on another device.
const TABLE = 'inclinometer_pending_imports';

export async function pushRemote(userId: string, rows: PendingRow[], savedAt: number): Promise<boolean> {
  try {
    const { error } = await supabase.from(TABLE).upsert({ user_id: userId, rows: rows as never, saved_at: new Date(savedAt).toISOString() }, { onConflict: 'user_id' });
    return !error;
  } catch { return false; }
}
export async function deleteRemote(userId: string): Promise<void> {
  try { await supabase.from(TABLE).delete().eq('user_id', userId); } catch { /* the consumed mark already hides it here */ }
}

// One lookup serves every open table: calls inside the gap reuse the last answer.
const MIN_GAP_MS = 4000;
let lastAt = 0;
let inFlight: Promise<boolean> | null = null;
export const resetRemoteSync = () => { lastAt = 0; inFlight = null; };
// Returns true when this browser's package changed. A failed lookup changes nothing: an error is
// never read as "the slot is empty", which would drop a valid package.
export function syncRemote(userId: string, storage: Storage, now = Date.now()): Promise<boolean> {
  if (inFlight) return inFlight;
  if (now - lastAt < MIN_GAP_MS) return Promise.resolve(false);
  lastAt = now;
  inFlight = (async () => {
    try {
      const { data, error } = await supabase.from(TABLE).select('rows, saved_at').eq('user_id', userId).maybeSingle();
      if (error) return false;
      return adoptRemote(storage, userId, data ? { rows: data.rows, savedAt: new Date(data.saved_at).getTime() } : null, Date.now());
    } catch { return false; }
    finally { inFlight = null; }
  })();
  return inFlight;
}
