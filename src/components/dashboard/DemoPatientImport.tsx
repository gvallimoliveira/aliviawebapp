import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { readDemoPatientSpec, demoPatientImportError } from '@/lib/demoPatientImport';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Upload, Loader2 } from 'lucide-react';

export default function DemoPatientImport({ clinicId }: { clinicId: string }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const queries = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [allowedFor, setAllowedFor] = useState<string | null>(null);
  const permissionKey = `${user?.id ?? ''}:${clinicId}`;
  const allowed = allowedFor === permissionKey;
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setAllowedFor(null);
    if (user?.id) void supabase.rpc('can_manage_demo_patients', { _actor: user.id, _clinic: clinicId }).then(({ data, error }) => {
      if (!cancelled && !error && data === true) setAllowedFor(`${user.id}:${clinicId}`);
    });
    return () => { cancelled = true; };
  }, [user?.id, clinicId]);

  const upload = async (file: File) => {
    if (!allowed || !user?.id || busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setResult(''); setFailed(false); setOpen(true);
    try {
      const body = await readDemoPatientSpec(file, clinicId);
      // Recheck the server-owned gate: ordinary app admins and clinic managers do not qualify.
      const access = await supabase.rpc('can_manage_demo_patients', { _actor: user.id, _clinic: clinicId });
      if (access.error) throw access.error;
      if (access.data !== true) { setAllowedFor(null); throw new Error('showcase.import_access'); }
      const { data, error } = await supabase.functions.invoke('seed-demo-patient', { body });
      if (error) throw error;
      if (!data || typeof data.patient_id !== 'string' || typeof data.records !== 'number') throw new Error('showcase.import_response');
      // Read actual tracked rows, paging past the database's 1,000-row response limit.
      const counts: Record<string, number> = { patients: 1 };
      let countWarning: string | undefined;
      try {
        let total = 0;
        for (let offset = 0; offset < data.records; offset += 1000) {
          const rows = await supabase.from('demo_patient_records').select('table_name').eq('patient_id', data.patient_id)
            .order('table_name').order('record_id').range(offset, offset + 999);
          if (rows.error) throw rows.error;
          for (const row of rows.data ?? []) { counts[row.table_name] = (counts[row.table_name] ?? 0) + 1; total++; }
        }
        if (total !== data.records) throw new Error('showcase.import_counts');
      } catch (error) { countWarning = await demoPatientImportError(error); }
      setResult(JSON.stringify({ ...data, counts: countWarning ? null : counts, ...(countWarning ? { counts_error: countWarning } : {}) }, null, 2));
      // Refresh independently: a refresh failure must never report a committed import as failed.
      void queries.invalidateQueries().catch(() => undefined);
      window.dispatchEvent(new CustomEvent('reload-pro-patients'));
    } catch (error) {
      const detail = await demoPatientImportError(error);
      setResult(detail.startsWith('showcase.') ? t(detail) : detail);
      setFailed(true);
    } finally { busyRef.current = false; setBusy(false); }
  };

  if (!allowed && !open) return null;
  return <section className="border-t border-border pt-4">
    {allowed && <>
      <Button type="button" variant="outline" disabled={busy} className="h-auto min-h-10 w-full whitespace-normal" onClick={() => fileRef.current?.click()}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" /> : <Upload className="mr-2 h-4 w-4 shrink-0" />}
        {t('showcase.import')}
      </Button>
      <input ref={fileRef} type="file" accept=".json,application/json" aria-label={t('showcase.import')} className="hidden" disabled={busy} onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void upload(file);
      }} />
    </>}
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(busy ? 'showcase.import_busy' : failed ? 'showcase.error' : 'showcase.import_success')}</DialogTitle>
          <DialogDescription>{t('showcase.import_result')}</DialogDescription>
        </DialogHeader>
        <pre role={failed ? 'alert' : 'status'} className="max-h-[55dvh] overflow-y-auto whitespace-pre-wrap break-all rounded-md border border-border bg-muted p-3 text-xs text-foreground">{busy ? t('showcase.import_busy') : result}</pre>
      </DialogContent>
    </Dialog>
  </section>;
}