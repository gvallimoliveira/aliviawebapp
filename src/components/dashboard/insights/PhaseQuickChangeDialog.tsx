import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, GraduationCap, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { DISCHARGE_PHASE, MACRO_PHASES, MAINTENANCE_PHASE, isMaintenancePhase } from "@/lib/periodization";
import type { PeriodizationCycle } from "@/lib/periodizationData";
import { dischargePlan, fetchCycles, markMaintenancePhase, reopenPlan, setCurrentMacroPhase } from "@/lib/periodizationData";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nulo quando o paciente ainda não tem plano: as fases padrão são listadas e o plano nasce ao marcar. */
  planId: string | null;
  /** Cria o plano (e o cadastro, se faltar) só quando o profissional marca uma fase. */
  ensurePlan?: () => Promise<string>;
  /** O plano recebeu alta: marcar uma fase volta a tratá-lo. */
  discharged?: boolean;
  /** Fase sugerida pela última avaliação; apenas destacada, nunca marcada sozinha. */
  suggestedPhaseName?: string | null;
  patientName: string;
  /** Chamada após uma mudança bem-sucedida para o card recarregar. */
  onChanged: () => void;
}

/**
 * Atalho do insight "Fase do tratamento (STEPS)": permite mudar a fase atual
 * do macrociclo (ou registrar a Alta) sem sair da aba Insights e abrir o
 * prontuário. Usa as mesmas funções do prontuário — nenhuma regra duplicada.
 */
const PhaseQuickChangeDialog = ({ open, onOpenChange, planId, ensurePlan, discharged, suggestedPhaseName, patientName, onChanged }: Props) => {
  const { toast } = useToast();
  const { language } = useLanguage();
  const lang = language as "pt" | "en" | "es";
  const t = (pt: string, en: string, es?: string) => (lang === "pt" ? pt : lang === "es" ? es ?? en : en);

  const [macros, setMacros] = useState<PeriodizationCycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmingDischarge, setConfirmingDischarge] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setConfirmingDischarge(false);
    if (!planId) {
      // Sem plano ainda: mostra as fases padrão do STEPS sem gravar nada.
      setMacros(MACRO_PHASES.map((p, i) => ({ id: `template:${p.key}`, plan_id: "", parent_id: null, level: "macro", name: p.name, goal: p.goal, exit_criteria: null, start_date: null, end_date: null, sort_order: i })));
      setLoading(false);
      return;
    }
    fetchCycles(planId)
      .then((cycles) => {
        if (cancelled) return;
        setMacros(cycles.filter((c) => c.level === "macro").sort((a, b) => a.sort_order - b.sort_order));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [open, planId]);

  const pick = async (cycle: PeriodizationCycle) => {
    setSavingId(cycle.id);
    try {
      let targetPlan = planId;
      let targetCycle = cycle.id;
      if (!targetPlan) {
        if (!ensurePlan) throw new Error(t("Plano do paciente indisponível.", "Patient plan unavailable.", "Plan del paciente no disponible."));
        targetPlan = await ensurePlan();
        const created = (await fetchCycles(targetPlan)).find((c) => c.level === "macro" && c.name === cycle.name);
        if (!created) throw new Error(t("Fase não encontrada no plano.", "Phase not found in the plan.", "Fase no encontrada en el plan."));
        targetCycle = created.id;
      } else if (discharged) {
        await reopenPlan(targetPlan);
      }
      await setCurrentMacroPhase(targetPlan, targetCycle);
      toast({
        title: t(`Fase atual: ${cycle.name}`, `Current phase: ${cycle.name}`, `Fase actual: ${cycle.name}`),
        description: t(
          "As datas das fases seguintes foram sugeridas a partir de hoje — ajuste no prontuário se precisar.",
          "The following phases' dates were suggested from today — adjust in the record if needed.",
          "Las fechas de las fases siguientes se sugirieron desde hoy — ajústalas en la ficha si es necesario.",
        ),
      });
      onChanged();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: t("Não foi possível mudar a fase", "Could not change the phase", "No se pudo cambiar la fase"), description: e?.message, variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  };

  /** Fase opcional de acompanhamento e prevenção: o ciclo nasce só quando é marcada. */
  const pickMaintenance = async () => {
    setSavingId("maintenance");
    try {
      let targetPlan = planId;
      if (!targetPlan) {
        if (!ensurePlan) throw new Error(t("Plano do paciente indisponível.", "Patient plan unavailable.", "Plan del paciente no disponible."));
        targetPlan = await ensurePlan();
      } else if (discharged) {
        await reopenPlan(targetPlan);
      }
      await markMaintenancePhase(targetPlan);
      toast({ title: t(`Fase atual: ${MAINTENANCE_PHASE.name}`, "Current phase: Follow-up and prevention", "Fase actual: Seguimiento y prevención") });
      onChanged();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: t("Não foi possível mudar a fase", "Could not change the phase", "No se pudo cambiar la fase"), description: e?.message, variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  };

  const discharge = async () => {
    setSavingId("discharge");
    try {
      if (!planId) return;
      await dischargePlan(planId);
      toast({
        title: t("Alta registrada", "Discharge recorded", "Alta registrada"),
        description: t(
          "O plano foi encerrado e o paciente sai da lista de fases em andamento.",
          "The plan was closed and the patient leaves the in-progress phase list.",
          "El plan se cerró y el paciente sale de la lista de fases en curso.",
        ),
      });
      onChanged();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: t("Não foi possível registrar a alta", "Could not record the discharge", "No se pudo registrar el alta"), description: e?.message, variant: "destructive" });
    } finally {
      setSavingId(null);
      setConfirmingDischarge(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">
            {t("Alterar fase — ", "Change phase — ", "Cambiar fase — ")}
            {patientName}
          </DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {t(
                "Toque na fase em que o paciente está agora. Se o tratamento terminou, registre a Alta para encerrar o plano.",
                "Tap the phase the patient is in now. If treatment is over, record Discharge to close the plan.",
                "Toca la fase en la que está el paciente ahora. Si el tratamiento terminó, registra el Alta para cerrar el plan.",
              )}
            </p>
            {macros.map((m) => (
              <div key={m.id} className="flex items-center gap-2 rounded-lg border border-border/60 p-2.5">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate flex items-center gap-2">
                    {m.name}
                    {m.is_current && !discharged && <Badge className="text-[10px]">{t("atual", "current", "actual")}</Badge>}
                    {!m.is_current && suggestedPhaseName === m.name && <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">{t("sugerida pela avaliação", "suggested by the assessment", "sugerida por la evaluación")}</Badge>}
                  </p>
                  {m.goal && <p className="text-[11px] text-muted-foreground truncate">{m.goal}</p>}
                </div>
                {(!m.is_current || discharged) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 rounded-xl text-[11px] shrink-0"
                    disabled={savingId !== null}
                    onClick={() => pick(m)}
                  >
                    {savingId === m.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3 mr-1" />}
                    {t("Marcar", "Mark", "Marcar")}
                  </Button>
                )}
              </div>
            ))}
            {!macros.some((m) => isMaintenancePhase(m.name)) && (
              <div className="flex items-center gap-2 rounded-lg border border-dashed border-border/60 p-2.5">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium flex items-center gap-2 flex-wrap">
                    {t(MAINTENANCE_PHASE.name, "Follow-up and prevention", "Seguimiento y prevención")}
                    <Badge variant="outline" className="text-[10px]">{t("opcional", "optional", "opcional")}</Badge>
                    {suggestedPhaseName === MAINTENANCE_PHASE.name && <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">{t("sugerida pela avaliação", "suggested by the assessment", "sugerida por la evaluación")}</Badge>}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{t(MAINTENANCE_PHASE.goal, "No active complaint — maintenance and prevention of recurrence", "Sin molestia activa — mantenimiento y prevención de recaídas")}</p>
                </div>
                <Button type="button" size="sm" variant="outline" className="h-7 rounded-xl text-[11px] shrink-0" disabled={savingId !== null} onClick={pickMaintenance} data-testid="mark-maintenance">
                  {savingId === "maintenance" ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3 mr-1" />}
                  {t("Marcar", "Mark", "Marcar")}
                </Button>
              </div>
            )}
            {planId && !discharged && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-2.5 space-y-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-emerald-700 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{DISCHARGE_PHASE.name}</p>
                  <p className="text-[11px] text-muted-foreground">{t(DISCHARGE_PHASE.goal, "Criteria met — treatment cycle closure", "Criterios cumplidos — cierre del ciclo de tratamiento")}</p>
                </div>
              </div>
              {confirmingDischarge ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 rounded-xl text-[11px]"
                    disabled={savingId !== null}
                    onClick={discharge}
                  >
                    {savingId === "discharge" ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                    {t("Confirmar alta", "Confirm discharge", "Confirmar alta")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 rounded-xl text-[11px]"
                    onClick={() => setConfirmingDischarge(false)}
                  >
                    {t("Cancelar", "Cancel", "Cancelar")}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 rounded-xl text-[11px]"
                  disabled={savingId !== null}
                  onClick={() => setConfirmingDischarge(true)}
                >
                  {t("Registrar alta e encerrar plano", "Record discharge and close plan", "Registrar alta y cerrar plan")}
                </Button>
              )}
            </div>}
            {discharged && <p className="text-[11px] text-muted-foreground">{t("Este paciente recebeu alta. Marcar uma fase reabre o tratamento.", "This patient was discharged. Marking a phase reopens treatment.", "Este paciente recibió el alta. Marcar una fase reabre el tratamiento.")}</p>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PhaseQuickChangeDialog;
