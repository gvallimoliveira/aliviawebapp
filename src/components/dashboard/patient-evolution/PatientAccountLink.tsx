import { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PATIENT_ACCOUNT_LINK_TEXTS } from "@/constants/patientAccountLinkTexts";

type Scope = { clinicId?: string | null; professionalId?: string | null };
const scopeArgs = ({ clinicId, professionalId }: Scope) => ({ _clinic_id: clinicId || null, _professional_id: clinicId ? null : professionalId || null });
const useTexts = () => {
  const { language } = useLanguage();
  return PATIENT_ACCOUNT_LINK_TEXTS[(language as keyof typeof PATIENT_ACCOUNT_LINK_TEXTS)] ?? PATIENT_ACCOUNT_LINK_TEXTS.pt;
};

/** Confirmation is the professional vouching for who created the account; it always asks first. */
function ConfirmAccountDialog({ email, scope, onClose }: { email: string | null; scope: Scope; onClose: (confirmed: boolean) => void }) {
  const t = useTexts();
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (!email) return;
    setBusy(true);
    // deno-lint-ignore no-explicit-any
    const { data, error } = await (supabase.rpc as any)("confirm_patient_account", { _email: email, ...scopeArgs(scope) });
    setBusy(false);
    if (error || data !== "linked") { toast.error(t.pro.confirmError); onClose(false); return; }
    toast.success(t.pro.confirmed);
    onClose(true);
  };
  return (
    <AlertDialog open={!!email} onOpenChange={(open) => { if (!open && !busy) onClose(false); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.pro.dialogTitle}</AlertDialogTitle>
          <AlertDialogDescription>{t.pro.dialogBody(email || "")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t.pro.cancel}</AlertDialogCancel>
          <AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); void confirm(); }}>
            {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}{t.pro.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** In the patient record: shows only while an account with this e-mail waits for confirmation. */
export function PatientAccountLinkNotice({ email, clinicId, professionalId }: Scope & { email?: string | null }) {
  const t = useTexts();
  const [pending, setPending] = useState(false);
  const [asking, setAsking] = useState(false);
  const clean = (email || "").trim().toLowerCase();

  useEffect(() => {
    setPending(false);
    if (!clean || (!clinicId && !professionalId)) return;
    let active = true;
    // deno-lint-ignore no-explicit-any
    (supabase.rpc as any)("get_patient_account_link_status", { _email: clean, ...scopeArgs({ clinicId, professionalId }) })
      .then(({ data, error }: { data: unknown; error: unknown }) => { if (active && !error) setPending(data === "pending"); });
    return () => { active = false; };
  }, [clean, clinicId, professionalId]);

  if (!pending) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
      <UserCheck className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">{t.pro.recordNotice}</span>
      <Button size="sm" variant="outline" className="h-7 border-amber-400 bg-transparent text-xs" onClick={() => setAsking(true)}>
        {t.pro.confirmButton}
      </Button>
      <ConfirmAccountDialog email={asking ? clean : null} scope={{ clinicId, professionalId }} onClose={(ok) => { setAsking(false); if (ok) setPending(false); }} />
    </div>
  );
}

/** Above the patient list: one compact line; the e-mails open on demand. */
export function PendingPatientAccountsNotice({ clinicId, professionalId }: Scope) {
  const t = useTexts();
  const [emails, setEmails] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!clinicId && !professionalId) return;
    // deno-lint-ignore no-explicit-any
    const { data, error } = await (supabase.rpc as any)("get_pending_patient_account_links", scopeArgs({ clinicId, professionalId }));
    if (!error) setEmails(((data as { email: string }[]) || []).map((r) => r.email));
  }, [clinicId, professionalId]);

  useEffect(() => { setEmails([]); void load(); }, [load]);

  if (!emails.length) return null;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
        <UserCheck className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1">{t.pro.listNotice(emails.length)}</span>
        <Button size="sm" variant="outline" className="h-8 border-amber-400 bg-transparent" onClick={() => setOpen(true)}>{t.pro.review}</Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" />{t.pro.listTitle}</DialogTitle>
            <DialogDescription>{t.pro.listBody}</DialogDescription>
          </DialogHeader>
          <ul className="max-h-72 space-y-2 overflow-y-auto">
            {emails.map((email) => (
              <li key={email} className="flex items-center justify-between gap-3 rounded-xl border border-border p-2.5">
                <span className="min-w-0 truncate text-sm">{email}</span>
                <Button size="sm" className="h-8 shrink-0" onClick={() => setAsking(email)}>{t.pro.confirmButton}</Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
      <ConfirmAccountDialog email={asking} scope={{ clinicId, professionalId }} onClose={(ok) => { setAsking(null); if (ok) void load(); }} />
    </>
  );
}
