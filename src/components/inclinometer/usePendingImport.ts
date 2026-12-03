import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { clearPending, markConsumed, PENDING_IMPORT_EVENT, PENDING_IMPORT_KEY, readPending, type PendingImport } from './pendingImport';
import { deleteRemote, syncRemote } from './pendingImportRemote';

// How often an open, visible table looks for measurements sent from another device of the same account.
export const REMOTE_POLL_MS = 8000;

// Watches for measurements sent from the inclinometer page, in this browser or from another device
// signed in to the same account (a phone measuring while the assessment is open on a tablet). The
// session is only read, never changed.
export function usePendingImport(enabled: boolean) {
  const [pending, setPending] = useState<PendingImport | null>(null);
  const current = useRef<PendingImport | null>(null);
  current.current = pending;
  useEffect(() => {
    if (!enabled) { setPending(null); return; }
    let cancelled = false;
    const userId = async () => (await supabase.auth.getSession()).data?.session?.user?.id ?? null;
    const read = async () => {
      try {
        if (!window.localStorage.getItem(PENDING_IMPORT_KEY)) { if (!cancelled) setPending(null); return; }
        const id = await userId();
        if (cancelled) return;
        setPending(readPending(window.localStorage, id, Date.now()));
      } catch { if (!cancelled) setPending(null); }
    };
    const sync = async () => {
      try {
        if (document.visibilityState !== 'visible') return;
        const id = await userId();
        if (!id || cancelled) return;
        if (await syncRemote(id, window.localStorage)) window.dispatchEvent(new Event(PENDING_IMPORT_EVENT));
      } catch { /* offline: the local package still works */ }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') { void read(); void sync(); } };
    const onChange = () => void read();
    const onFocus = () => { void read(); void sync(); };
    void read(); void sync();
    const timer = window.setInterval(() => void sync(), REMOTE_POLL_MS);
    window.addEventListener('storage', onChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener(PENDING_IMPORT_EVENT, onChange);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('storage', onChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(PENDING_IMPORT_EVENT, onChange);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled]);
  const discard = useCallback(() => {
    const used = current.current;
    try {
      if (used) markConsumed(window.localStorage, used.savedAt);
      clearPending(window.localStorage);
    } catch { /* storage blocked */ }
    if (used?.shared) void deleteRemote(used.userId);
    setPending(null);
    window.dispatchEvent(new Event(PENDING_IMPORT_EVENT));
  }, []);
  return { pending, discard };
}
