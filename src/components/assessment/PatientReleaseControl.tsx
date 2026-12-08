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
  /** Uma linha discreta, para viver dentro do cartão da hipótese no prontuário. */
  compact?: boolean;
}

/** Mantém em sincronia os controles da mesma avaliação abertos em telas diferentes. */
const RELEASE_EVENT = "alivia:assessment-release-changed";

/**
 * Care-team switch that decides whether the patient sees this assessment in the
 * patient panel. Off by default; turning it on asks for confirmation first.
 * When the caller's row does not carry the flag, the saved value is read here,
 * so the switch never shows "off" for an assessment that is already released.
 */
const PatientReleaseControl = ({ assessment, onChanged, compact }: Props) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const known = typeof assessment.patient_released === "boolean";
  const [released, setReleased] = useState(!!assessment.patient_released);
  const [ready, setReady] = useState(known);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (typeof assessment.patient_released === "boolean") {
      setReleased(assessment.patient_released);
      setReady(true);
      return;
    }
    let cancelled = false;
    setReady(false);
    (supabase as any).from("assessments").select("patient_released").eq("id", assessment.id).maybeSingle()
      .then(({ data, error }: any) => {
        // Sem leitura confiável o controle fica travado: nunca mostrar "desligado" por suposição.
        if (cancelled || error || !data) return;
        setReleased(!!data.patient_released);
        setReady(true);
      });
    return () => { cancelled = true; };
  }, [assessment.id, assessment.patient_released]);

  useEffect(() => {
    const onOther = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d?.id === assessment.id) { setReleased(!!d.released); setReady(true); }
    };
    window.addEventListener(RELEASE_EVENT, onOther);
    return () => window.removeEventListener(RELEASE_EVENT, onOther);
  }, [assessment.id]);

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
    window.dispatchEvent(new CustomEvent(RELEASE_EVENT, { detail: { id: assessment.id, released: next } }));
    toast({ title: t(next ? "assessment.release.released_toast" : "assessment.release.hidden_toast") });
    onChanged?.(next);
  };

  return (
    <>
      <div
        className={compact
          ? `flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${released ? "border-primary/30 bg-primary/[0.04]" : "border-border bg-muted/30"}`
          : `flex items-center gap-3 rounded-2xl border p-3 ${released ? "border-primary/30 bg-primary/[0.04]" : "border-border bg-muted/30"}`}
        data-testid={compact ? "patient-release-quick" : "patient-release-control"}
      >
        {released ? <Eye className="h-4 w-4 shrink-0 text-primary" /> : <EyeOff className="h-4 w-4 shrink-0 text-muted-foreground" />}
        <div className="min-w-0 flex-1">
          <label htmlFor={`release-${compact ? "quick-" : ""}${assessment.id}`} className={`block font-medium text-foreground ${compact ? "text-xs" : "text-sm"}`}>
            {t("assessment.release.label")}
          </label>
          <p className={compact ? "text-[11px] leading-snug text-muted-foreground" : "text-xs text-muted-foreground"} data-testid="patient-release-hint">
            {ready ? t(released ? "assessment.release.on_hint" : "assessment.release.off_hint") : "…"}
          </p>
        </div>
        {(saving || !ready) && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />}
        <Switch
          id={`release-${compact ? "quick-" : ""}${assessment.id}`}
          checked={released}
          disabled={saving || !ready}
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
