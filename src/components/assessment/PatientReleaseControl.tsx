import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  assessment: { id: string; patient_released?: boolean | null };
  onChanged?: (released: boolean) => void;
}

/**
 * Care-team switch that decides whether the patient sees this assessment in the
 * patient panel. Off by default; turning it on asks for confirmation first.
 */
const PatientReleaseControl = ({ assessment, onChanged }: Props) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [released, setReleased] = useState(!!assessment.patient_released);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setReleased(!!assessment.patient_released); }, [assessment.id, assessment.patient_released]);

  const save = async (next: boolean) => {
    setSaving(true);
    const { error } = await (supabase.rpc as any)("set_assessment_patient_release", {
      _assessment_id: assessment.id,
      _released: next,
    });
    setSaving(false);
    if (error) {
      toast({ title: t("assessment.release.error"), variant: "destructive" });
      return;
    }
    setReleased(next);
    toast({ title: t(next ? "assessment.release.released_toast" : "assessment.release.hidden_toast") });
    onChanged?.(next);
  };

  return (
    <>
      <div
        className={`flex items-center gap-3 rounded-2xl border p-3 ${released ? "border-primary/30 bg-primary/[0.04]" : "border-border bg-muted/30"}`}
        data-testid="patient-release-control"
      >
        {released ? <Eye className="h-4 w-4 shrink-0 text-primary" /> : <EyeOff className="h-4 w-4 shrink-0 text-muted-foreground" />}
        <div className="min-w-0 flex-1">
          <label htmlFor={`release-${assessment.id}`} className="block text-sm font-medium text-foreground">
            {t("assessment.release.label")}
          </label>
          <p className="text-xs text-muted-foreground" data-testid="patient-release-hint">
            {t(released ? "assessment.release.on_hint" : "assessment.release.off_hint")}
          </p>
        </div>
        {saving && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />}
        <Switch
          id={`release-${assessment.id}`}
          checked={released}
          disabled={saving}
          onCheckedChange={(next) => { if (next) setConfirmOpen(true); else void save(false); }}
        />
      </div>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("assessment.release.confirm_title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("assessment.release.confirm_desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("assessment.release.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmOpen(false); void save(true); }}>
              {t("assessment.release.confirm_cta")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default PatientReleaseControl;
