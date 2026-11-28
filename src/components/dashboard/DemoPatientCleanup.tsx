import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { Trash2 } from "lucide-react";

export default function DemoPatientCleanup({ clinicId, clinicName }: { clinicId: string; clinicName: string }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const queries = useQueryClient();
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setAllowed(false); setOpen(false); setCount(null); setConfirmation("");
    if (!user?.id) return;
    void supabase.rpc("can_manage_demo_patients", { _actor: user.id, _clinic: clinicId }).then(({ data, error }) => {
      if (!cancelled) setAllowed(!error && data === true);
    });
    return () => { cancelled = true; };
  }, [user?.id, clinicId]);
  const review = async () => {
    setBusy(true); setCount(null); setConfirmation("");
    try {
      const { data, error } = await supabase.rpc("demo_patient_inventory", { _clinic: clinicId });
      if (error) throw error;
      const n = data && typeof data === "object" && !Array.isArray(data) ? data.patients : null;
      if (typeof n !== "number") throw new Error(t("showcase.error"));
      setCount(n); setOpen(true);
    } catch (error) { toast({ title: t("showcase.error"), description: error instanceof Error ? error.message : String(error), variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (count === null || count === 0 || confirmation !== clinicName) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("delete_demo_patients", { _clinic: clinicId, _expected: count });
      if (error) throw error;
      if (!data || typeof data !== "object" || Array.isArray(data) || data.deleted !== count) throw new Error(t("showcase.error"));
      setOpen(false); setCount(null); setConfirmation("");
      await queries.invalidateQueries();
      window.dispatchEvent(new CustomEvent("reload-pro-patients"));
      toast({ title: t("showcase.success") });
    } catch (error) { toast({ title: t("showcase.error"), description: error instanceof Error ? error.message : String(error), variant: "destructive" }); }
    finally { setBusy(false); }
  };
  if (!allowed) return null;
  return <section className="border-t border-border pt-4">
    <Button type="button" variant="outline" disabled={busy} onClick={() => void review()} className="h-auto min-h-10 w-full whitespace-normal text-destructive">
      <Trash2 className="mr-2 h-4 w-4 shrink-0" />{t("showcase.delete")}
    </Button>
    <AlertDialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
      <AlertDialogContent className="max-h-[85dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("showcase.delete")}</AlertDialogTitle>
          <AlertDialogDescription>{t("showcase.confirm").replace("{count}", String(count ?? 0)).replace("{clinic}", clinicName)}</AlertDialogDescription>
        </AlertDialogHeader>
        <Label htmlFor="confirm-showcase-clinic">{t("showcase.type_name")}</Label>
        <Input id="confirm-showcase-clinic" autoComplete="off" value={confirmation} disabled={busy} onChange={e => setConfirmation(e.target.value)} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t("showcase.cancel")}</AlertDialogCancel>
          <Button type="button" variant="destructive" disabled={busy || !count || confirmation !== clinicName} onClick={() => void remove()}>{t("showcase.remove")}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}