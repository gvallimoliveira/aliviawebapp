import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Info, Loader2, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

type Access = { enforced: boolean; status: "new" | "no_account" | "pending" | "linked" | "authorized"; until?: string };

/** Releases the access of an e-mail the care team holds, before its account exists (valid for 7 days). */
export async function authorizePatientAccount(email: string, scope: Scope): Promise<"authorized" | "account_exists" | "error"> {
  // deno-lint-ignore no-explicit-any
  const { data, error } = await (supabase.rpc as any)("authorize_patient_account", { _email: email.trim().toLowerCase(), ...scopeArgs(scope) });
  if (error) return "error";
  return data === "authorized" || data === "account_exists" ? data : "error";
}

/**
 * In the registration form, under the e-mail: release, confirm or see the patient's app access.
 * A saved e-mail acts at once; a new or changed one is released when the form is saved.
 * Renders nothing while the confirmation rule is switched off.
 */
export function PatientAccountAccessField({
  email, savedEmail, clinicId, professionalId, releaseOnSave, onReleaseOnSaveChange,
}: Scope & { email: string; savedEmail?: string | null; releaseOnSave: boolean; onReleaseOnSaveChange: (next: boolean) => void }) {
  const t = useTexts();
  const { language } = useLanguage();
  const clean = email.trim().toLowerCase();
  const saved = (savedEmail || "").trim().toLowerCase();
  const isSaved = !!saved && clean === saved;
  const [access, setAccess] = useState<Access | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  const load = useCallback(async () => {
    if (!clinicId && !professionalId) return;
    try {
      // deno-lint-ignore no-explicit-any
      const { data, error } = await (supabase.rpc as any)("get_patient_account_access", { _email: isSaved ? saved : null, ...scopeArgs({ clinicId, professionalId }) });
      if (!error && data) setAccess(data as Access);
    } catch {
      /* a failed lookup only hides this box; the registration itself must keep working */
    }
  }, [clinicId, professionalId, isSaved, saved]);
  useEffect(() => { void load(); }, [load]);

  if (!access?.enforced) return null;
  const status = isSaved ? access.status : "new";
  const release = async (next: boolean) => {
    if (status === "new") { onReleaseOnSaveChange(next); return; }
    setBusy(true);
    if (next) {
      const result = await authorizePatientAccount(saved, { clinicId, professionalId });
      if (result === "authorized") toast.success(t.pro.released);
      else toast.error(result === "account_exists" ? t.pro.accountExists : t.pro.releaseError);
    } else {
      // deno-lint-ignore no-explicit-any
      const { error } = await (supabase.rpc as any)("revoke_patient_account_authorization", { _email: saved, ...scopeArgs({ clinicId, professionalId }) });
      if (error) toast.error(t.pro.releaseError); else toast.success(t.pro.releaseCanceled);
    }
    await load();
    setBusy(false);
  };
  const until = access.until
    ? new Date(access.until).toLocaleDateString(language === "pt" ? "pt-BR" : language === "es" ? "es-ES" : "en-US", { day: "2-digit", month: "2-digit" })
    : "";

  return (
    <div data-testid="patient-account-access" className="mt-2 rounded-xl border border-border bg-muted/30 px-3 py-2 text-xs">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 font-medium text-foreground">{t.pro.accessLabel}</span>
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" aria-label={t.pro.infoLabel} className="shrink-0 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground">
              <Info className="h-4 w-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 text-xs leading-relaxed">
            <p className="mb-1 font-semibold">{t.pro.infoLabel}</p>
            {t.pro.info}
          </PopoverContent>
        </Popover>
      </div>
      {status === "linked" && (
        <p className="mt-1.5 flex items-center gap-1.5 text-muted-foreground"><CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />{t.pro.linkedForm}</p>
      )}
      {status === "pending" && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1 text-muted-foreground">{t.pro.waitingForm}</span>
          <Button type="button" size="sm" className="h-7 text-xs" onClick={() => setAsking(true)}>{t.pro.confirmButton}</Button>
        </div>
      )}
      {(status === "new" || status === "no_account" || status === "authorized") && (
        <label className="mt-1.5 flex items-center gap-2">
          <Switch
            checked={status === "authorized" || (status === "new" && releaseOnSave && !!clean)}
            disabled={busy || !clean}
            onCheckedChange={(next) => void release(next)}
          />
          <span className="min-w-0 flex-1 text-muted-foreground">
            {status === "authorized" ? t.pro.releasedUntil(until) : !clean ? t.pro.needEmail : `${t.pro.releaseSwitch}. ${t.pro.releaseHint}`}
          </span>
          {busy && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />}
        </label>
      )}
      <ConfirmAccountDialog email={asking ? saved : null} scope={{ clinicId, professionalId }} onClose={(ok) => { setAsking(false); if (ok) void load(); }} />
    </div>
  );
}
