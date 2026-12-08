import { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PATIENT_ACCOUNT_LINK_TEXTS } from "@/constants/patientAccountLinkTexts";

type Overview = { enforced: boolean; armed_before: boolean; waiting: number; released: number };

/** One switch arms or disarms the patient-account confirmation; disarmed, the app behaves as before. */
const PatientLinkEnforcementCard = ({ language }: { language: string }) => {
  const t = (PATIENT_ACCOUNT_LINK_TEXTS[language as keyof typeof PATIENT_ACCOUNT_LINK_TEXTS] ?? PATIENT_ACCOUNT_LINK_TEXTS.pt).admin;
  const [data, setData] = useState<Overview | null>(null);
  const [target, setTarget] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    // deno-lint-ignore no-explicit-any
    const { data: overview, error } = await (supabase.rpc as any)("admin_patient_link_overview");
    if (!error && overview) setData(overview as Overview);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const apply = async () => {
    if (target === null) return;
    setBusy(true);
    // deno-lint-ignore no-explicit-any
    const { data: overview, error } = await (supabase.rpc as any)("admin_set_patient_link_enforced", { _on: target });
    setBusy(false);
    setTarget(null);
    if (error || !overview) { toast.error(t.error); return; }
    setData(overview as Overview);
    toast.success(t.saved);
  };

  if (!data) return null;
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">{t.title}</h3>
            <Badge variant={data.enforced ? "default" : "secondary"}>{data.enforced ? t.on : t.off}</Badge>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t.description}</p>
          <p className="mt-2 text-xs text-muted-foreground">{t.waiting(data.waiting)} · {t.released(data.released)}</p>
        </div>
        <Switch checked={data.enforced} disabled={busy} aria-label={t.title} onCheckedChange={(next) => setTarget(next)} />
      </div>
      <AlertDialog open={target !== null} onOpenChange={(open) => { if (!open && !busy) setTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{target ? t.armTitle : t.disarmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {target ? (data.armed_before ? t.armBody : t.armBodyFirst) : t.disarmBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); void apply(); }}>
              {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}{t.apply}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PatientLinkEnforcementCard;
