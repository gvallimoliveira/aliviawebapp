import { useCallback, useEffect, useState } from "react";
import { Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import PhaseQuickChangeDialog from "../insights/PhaseQuickChangeDialog";
import { DISCHARGE_PHASE } from "@/lib/periodization";
import { createPlanWithTemplate, fetchActivePlan } from "@/lib/periodizationData";
import { fetchLoadMonitoring } from "@/lib/loadMonitoringData";
import { STEPS_PHASE_EVENT, stepsStepLabel, suggestStepsStep, type StepsLang } from "@/lib/stepsPhase";
import { cn } from "@/lib/utils";

interface Props {
  patientId: string | null;
  patientName: string | null;
  patientEmail: string | null;
  professionalId?: string | null;
  clinicId?: string | null;
  latestAssessment?: { id?: string; pain_score?: number | null; anamnesis_data?: any } | null;
  readOnly?: boolean;
}

interface State { patientId: string | null; planId: string | null; discharged: boolean; step: string | null; review: boolean }

/**
 * Selo do degrau do STEPS no topo do prontuário: mostra o degrau escolhido e
 * abre o seletor, sem ativar o controle de carga. O degrau vive no plano do
 * paciente, separado das fases do macrociclo, e só existe quando o
 * profissional escolhe. Degrau migrado automaticamente aparece pedindo revisão.
 */
const StepsPhaseQuick = ({ patientId, patientName, patientEmail, professionalId, clinicId, latestAssessment, readOnly }: Props) => {
  const { language } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as StepsLang;
  const t = (pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);
  const [state, setState] = useState<State | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      let id = patientId;
      if (!id) id = (await fetchLoadMonitoring({ patientName, patientEmail, professionalId, clinicId })).patientId;
      if (!id) return setState({ patientId: null, planId: null, discharged: false, step: null, review: false });
      const plan = await fetchActivePlan(id);
      if (!plan) return setState({ patientId: id, planId: null, discharged: false, step: null, review: false });
      const discharged = plan.status === "completed";
      setState({ patientId: id, planId: plan.id, discharged, step: discharged ? null : plan.steps_step ?? null, review: !discharged && !!plan.steps_step_review });
    } catch {
      // Sem leitura confiável o selo não aparece: melhor ausente do que errado.
      setState(null);
    }
  }, [patientId, patientName, patientEmail, professionalId, clinicId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const onChange = () => { void load(); };
    window.addEventListener(STEPS_PHASE_EVENT, onChange);
    return () => window.removeEventListener(STEPS_PHASE_EVENT, onChange);
  }, [load]);

  /** Cria o cadastro (sem ligar o controle de carga) e o plano só quando o degrau é confirmado. */
  const ensurePlan = async (): Promise<string> => {
    let id = state?.patientId ?? null;
    if (!id) {
      const { data, error } = await supabase.from("patients").insert({
        full_name: patientName || patientEmail || "Paciente",
        email: patientEmail || null,
        clinic_id: clinicId || null,
        professional_id: clinicId ? null : professionalId || null,
      }).select("id").single();
      if (error) throw error;
      id = data.id;
    }
    const plan = await createPlanWithTemplate({ patientId: id, professionalId, clinicId, assessmentId: latestAssessment?.id ?? null });
    return plan.id;
  };

  if (!state) return null;
  const current = state.discharged ? DISCHARGE_PHASE.name : stepsStepLabel(state.step, lang);
  if (readOnly && !current) return null;
  const label = current ?? t("definir degrau", "set step", "definir escalón");
  const suggested = suggestStepsStep(latestAssessment);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={readOnly}
        data-testid="steps-phase-quick"
        title={t("Degrau do STEPS — visível ao paciente", "STEPS step — visible to the patient", "Escalón del STEPS — visible para el paciente")}
        className={cn(
          "h-6 max-w-full gap-1 rounded-full px-2 text-[11px] font-medium disabled:opacity-100",
          state.review ? "border-amber-500/50 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400" : "border-primary/30 text-primary hover:bg-primary/10",
        )}
        onClick={() => setOpen(true)}
      >
        <Route className="h-3 w-3 shrink-0" />
        <span className="truncate">STEPS: {label}</span>
        {state.review && <span className="shrink-0 font-semibold" data-testid="steps-review-flag">· {t("revisar", "review", "revisar")}</span>}
      </Button>
      {!readOnly && (
        <PhaseQuickChangeDialog
          open={open}
          onOpenChange={setOpen}
          planId={state.planId}
          ensurePlan={ensurePlan}
          suggestedSteps={!state.step && suggested ? [suggested] : []}
          patientName={patientName || patientEmail || ""}
          onChanged={() => { void load(); }}
        />
      )}
    </>
  );
};

export default StepsPhaseQuick;
