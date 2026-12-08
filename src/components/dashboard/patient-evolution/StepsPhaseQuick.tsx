import { useCallback, useEffect, useState } from "react";
import { Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import PhaseQuickChangeDialog from "../insights/PhaseQuickChangeDialog";
import { DISCHARGE_PHASE } from "@/lib/periodization";
import { createPlanWithTemplate, fetchActivePlan, fetchCycles } from "@/lib/periodizationData";
import { fetchLoadMonitoring } from "@/lib/loadMonitoringData";
import { STEPS_PHASE_EVENT, suggestStepsPhaseName } from "@/lib/stepsPhase";

interface Props {
  patientId: string | null;
  patientName: string | null;
  patientEmail: string | null;
  professionalId?: string | null;
  clinicId?: string | null;
  latestAssessment?: { id?: string; pain_score?: number | null; anamnesis_data?: any } | null;
  readOnly?: boolean;
}

interface State { patientId: string | null; planId: string | null; discharged: boolean; phase: string | null }

/**
 * Selo da fase STEPS no topo do prontuário: mostra a fase marcada e troca em
 * um toque, sem ativar o controle de carga. Usa o mesmo plano do macrociclo,
 * então as duas telas nunca divergem. A fase só existe quando o profissional marca.
 */
const StepsPhaseQuick = ({ patientId, patientName, patientEmail, professionalId, clinicId, latestAssessment, readOnly }: Props) => {
  const { language } = useLanguage();
  const t = (pt: string, en: string, es: string) => (language === "pt" ? pt : language === "es" ? es : en);
  const [state, setState] = useState<State | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      let id = patientId;
      if (!id) id = (await fetchLoadMonitoring({ patientName, patientEmail, professionalId, clinicId })).patientId;
      if (!id) return setState({ patientId: null, planId: null, discharged: false, phase: null });
      const plan = await fetchActivePlan(id);
      if (!plan) return setState({ patientId: id, planId: null, discharged: false, phase: null });
      const discharged = plan.status === "completed";
      const current = discharged ? null : (await fetchCycles(plan.id)).find((c) => c.level === "macro" && c.is_current);
      setState({ patientId: id, planId: plan.id, discharged, phase: discharged ? DISCHARGE_PHASE.name : current?.name ?? null });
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

  /** Cria o cadastro (sem ligar o controle de carga) e o plano só quando a fase é marcada. */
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
  if (readOnly && !state.phase) return null;
  const label = state.phase ?? t("definir fase", "set phase", "definir fase");

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={readOnly}
        data-testid="steps-phase-quick"
        title={t("Fase do tratamento (STEPS) — visível ao paciente", "Treatment phase (STEPS) — visible to the patient", "Fase del tratamiento (STEPS) — visible para el paciente")}
        className="h-6 max-w-full gap-1 rounded-full border-primary/30 px-2 text-[11px] font-medium text-primary hover:bg-primary/10 disabled:opacity-100"
        onClick={() => setOpen(true)}
      >
        <Route className="h-3 w-3 shrink-0" />
        <span className="truncate">STEPS: {label}</span>
      </Button>
      {!readOnly && (
        <PhaseQuickChangeDialog
          open={open}
          onOpenChange={setOpen}
          planId={state.planId}
          ensurePlan={ensurePlan}
          discharged={state.discharged}
          suggestedPhaseName={state.phase ? null : suggestStepsPhaseName(latestAssessment)}
          patientName={patientName || patientEmail || ""}
          onChanged={() => { void load(); }}
        />
      )}
    </>
  );
};

export default StepsPhaseQuick;
