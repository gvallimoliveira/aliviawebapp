import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { clearPending, PENDING_IMPORT_EVENT, PENDING_IMPORT_KEY, readPending, type PendingImport } from './pendingImport';

// Watches for measurements sent from the inclinometer page. The session is only looked up when a
// package exists, so forms that never use the tool pay nothing; the session itself is never changed.
export function usePendingImport(enabled: boolean) {
  const [pending, setPending] = useState<PendingImport | null>(null);
  useEffect(() => {
    if (!enabled) { setPending(null); return; }
    let cancelled = false;
    const read = async () => {
      try {
        if (!window.localStorage.getItem(PENDING_IMPORT_KEY)) { if (!cancelled) setPending(null); return; }
        const { data } = await supabase.auth.getSession();
        if (cancelled) return;
        setPending(readPending(window.localStorage, data?.session?.user?.id, Date.now()));
      } catch { if (!cancelled) setPending(null); }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') void read(); };
    const onChange = () => void read();
    void read();
    window.addEventListener('storage', onChange);
    window.addEventListener('focus', onChange);
    window.addEventListener(PENDING_IMPORT_EVENT, onChange);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener('storage', onChange);
      window.removeEventListener('focus', onChange);
      window.removeEventListener(PENDING_IMPORT_EVENT, onChange);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled]);
  const discard = useCallback(() => {
    try { clearPending(window.localStorage); } catch { /* storage blocked */ }
    setPending(null);
    window.dispatchEvent(new Event(PENDING_IMPORT_EVENT));
  }, []);
  return { pending, discard };
}
