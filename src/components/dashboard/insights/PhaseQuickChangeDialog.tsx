import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, GraduationCap, History, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { DISCHARGE_PHASE } from "@/lib/periodization";
import type { StepsHistoryEntry } from "@/lib/periodizationData";
import { confirmStepsStep, dischargePlan, fetchPlanById, fetchStepsHistory, setStepsStep } from "@/lib/periodizationData";
import { STEPS_MAINTENANCE, STEPS_STEPS, isStepsStep, stepsPatientLabel, stepsStepLabel, type StepsLang, type StepsStep, type StepsStepDef } from "@/lib/stepsPhase";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nulo quando o paciente ainda não tem plano: o plano nasce só ao confirmar um degrau. */
  planId: string | null;
  /** Cria o plano (e o cadastro, se faltar) só quando o profissional confirma um degrau. */
  ensurePlan?: () => Promise<string>;
  /** Degraus sugeridos; apenas destacados, nunca aplicados sozinhos. */
  suggestedSteps?: StepsStep[];
  /** De onde vem a sugestão: última avaliação ou fase do macrociclo recém-marcada. */
  suggestionSource?: "assessment" | "macro";
  patientName: string;
  /** Chamada após uma mudança bem-sucedida para a tela de origem recarregar. */
  onChanged: () => void;
}

interface Loaded { step: StepsStep | null; discharged: boolean; review: boolean; history: StepsHistoryEntry[] }
const EMPTY: Loaded = { step: null, discharged: false, review: false, history: [] };

/**
 * Seletor "Degrau do STEPS": o profissional escolhe um dos 6 degraus, a fase
 * opcional de acompanhamento e prevenção ou a alta, sempre com confirmação.
 * Pode avançar, voltar ou pular; nada muda sozinho. Usado pelo selo do
 * prontuário, pelo insight de degraus e pela sugestão do macrociclo.
 */
const PhaseQuickChangeDialog = ({ open, onOpenChange, planId, ensurePlan, suggestedSteps = [], suggestionSource = "assessment", patientName, onChanged }: Props) => {
  const { toast } = useToast();
  const { language } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as StepsLang;
  const t = (pt: string, en: string, es?: string) => (lang === "pt" ? pt : lang === "es" ? es ?? en : en);

  const [loaded, setLoaded] = useState<Loaded>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selected, setSelected] = useState<StepsStep | null>(null);
  const [saving, setSaving] = useState<"step" | "discharge" | null>(null);
  const [confirmingDischarge, setConfirmingDischarge] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setConfirmingDischarge(false);
    setSelected(null);
    setLoadFailed(false);
    if (!planId) {
      // Sem plano ainda: lista os degraus sem gravar nada.
      setLoaded(EMPTY);
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([fetchPlanById(planId), fetchStepsHistory(planId).catch(() => [] as StepsHistoryEntry[])])
      .then(([plan, history]) => {
        if (cancelled) return;
        const discharged = plan?.status === "completed";
        const step = !discharged && isStepsStep(plan?.steps_step) ? plan.steps_step : null;
        setLoaded({ step, discharged, review: !discharged && !!plan?.steps_step_review, history });
        // Aviso de revisão: o degrau migrado já vem selecionado, faltando só confirmar.
        if (step && plan?.steps_step_review) setSelected(step);
      })
      // Sem leitura confiável não se oferece a troca: um degrau errado valeria como decisão clínica.
      .catch(() => { if (!cancelled) setLoadFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, planId]);

  const unchanged = selected !== null && selected === loaded.step && !loaded.review;

  const confirm = async () => {
    if (!selected || unchanged) return;
    setSaving("step");
    try {
      let targetPlan = planId;
      if (!targetPlan) {
        if (!ensurePlan) throw new Error(t("Plano do paciente indisponível.", "Patient plan unavailable.", "Plan del paciente no disponible."));
        targetPlan = await ensurePlan();
      }
      if (selected === loaded.step) await confirmStepsStep(targetPlan);
      else await setStepsStep(targetPlan, selected, { reopen: loaded.discharged });
      toast({
        title: t(`Degrau do STEPS: ${stepsStepLabel(selected, lang)}`, `STEPS step: ${stepsStepLabel(selected, lang)}`, `Escalón del STEPS: ${stepsStepLabel(selected, lang)}`),
        description: t(`O paciente vê: ${stepsPatientLabel(selected, lang)}.`, `The patient sees: ${stepsPatientLabel(selected, lang)}.`, `El paciente ve: ${stepsPatientLabel(selected, lang)}.`),
      });
      onChanged();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: t("Não foi possível mudar o degrau", "Could not change the step", "No se pudo cambiar el escalón"), description: e?.message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const discharge = async () => {
    if (!planId) return;
    setSaving("discharge");
    try {
      await dischargePlan(planId);
      toast({
        title: t("Alta registrada", "Discharge recorded", "Alta registrada"),
        description: t(
          "O plano foi encerrado e o paciente sai da lista de degraus em andamento.",
          "The plan was closed and the patient leaves the in-progress step list.",
          "El plan se cerró y el paciente sale de la lista de escalones en curso.",
        ),
      });
      onChanged();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: t("Não foi possível registrar a alta", "Could not record the discharge", "No se pudo registrar el alta"), description: e?.message, variant: "destructive" });
    } finally {
      setSaving(null);
      setConfirmingDischarge(false);
    }
  };

  const suggestionBadge = suggestionSource === "macro"
    ? t("equivale à fase do macrociclo", "matches the macrocycle phase", "equivale a la fase del macrociclo")
    : t("sugerido pela avaliação", "suggested by the assessment", "sugerido por la evaluación");

  const option = (def: StepsStepDef, n: number | null) => {
    const isCurrent = loaded.step === def.step;
    const isSelected = selected === def.step;
    return (
      <button
        key={def.step}
        type="button"
        role="radio"
        aria-checked={isSelected}
        data-testid={`steps-option-${def.step}`}
        disabled={saving !== null}
        onClick={() => setSelected(def.step)}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg border p-2.5 text-left transition-colors",
          n ? "border-border/60" : "border-dashed border-border/60",
          isSelected ? "border-primary bg-primary/10" : "hover:border-primary/40 hover:bg-primary/5",
        )}
      >
        <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold", isSelected || isCurrent ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
          {n ?? "+"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
            {def.technical[lang]}
            {isCurrent && <Badge className="text-[10px]">{t("atual", "current", "actual")}</Badge>}
            {!n && <Badge variant="outline" className="text-[10px]">{t("opcional", "optional", "opcional")}</Badge>}
            {!isCurrent && suggestedSteps.includes(def.step) && <Badge variant="outline" className="border-primary/40 text-[10px] text-primary">{suggestionBadge}</Badge>}
          </span>
          <span className="block text-[11px] text-muted-foreground">
            {t("Paciente lê", "Patient reads", "El paciente lee")}: {def.lay[lang]}
          </span>
        </span>
      </button>
    );
  };

  const historyLine = (h: StepsHistoryEntry) => {
    const name = (s: string | null) => (s === "discharge" ? DISCHARGE_PHASE.name : stepsStepLabel(s, lang) ?? "—");
    const when = new Date(h.changed_at).toLocaleDateString(lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US", { day: "2-digit", month: "short", year: "numeric" });
    const what = h.source === "migration" ? t(`${name(h.step)} (migrado do macrociclo)`, `${name(h.step)} (migrated from the macrocycle)`, `${name(h.step)} (migrado del macrociclo)`)
      : h.source === "confirmed" ? t(`${name(h.step)} confirmado`, `${name(h.step)} confirmed`, `${name(h.step)} confirmado`)
      : h.previous_step && h.previous_step !== h.step ? `${name(h.previous_step)} → ${name(h.step)}`
      : name(h.step);
    return <li key={h.id} className="flex gap-2"><span className="w-[84px] shrink-0 tabular-nums text-muted-foreground">{when}</span><span className="min-w-0">{what}</span></li>;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] max-w-md flex-col overflow-hidden p-4 sm:p-6">
        <DialogHeader className="shrink-0 pr-6 text-left">
          <DialogTitle className="text-base">{t("Degrau do STEPS", "STEPS step", "Escalón del STEPS")} — {patientName}</DialogTitle>
          <DialogDescription className="text-xs">
            {t(
              "Escolha o degrau em que o paciente está e confirme. Você pode avançar, voltar ou pular degraus; nada muda sozinho.",
              "Choose the step the patient is on and confirm. You can move forward, back or skip steps; nothing changes automatically.",
              "Elige el escalón en que está el paciente y confirma. Puedes avanzar, volver o saltar escalones; nada cambia solo.",
            )}
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : loadFailed ? (
          <p className="py-4 text-sm text-destructive">{t("Não foi possível ler o degrau atual. Feche e tente de novo.", "Could not read the current step. Close and try again.", "No se pudo leer el escalón actual. Cierra e inténtalo de nuevo.")}</p>
        ) : (
          <div className="min-h-0 space-y-2 overflow-y-auto overscroll-contain pr-1">
            {loaded.review && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-foreground" data-testid="steps-review-notice">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <p>{t(
                  "Degrau migrado automaticamente a partir da fase do macrociclo. Revise: confirme este degrau ou escolha outro.",
                  "Step migrated automatically from the macrocycle phase. Review it: confirm this step or choose another.",
                  "Escalón migrado automáticamente desde la fase del macrociclo. Revisa: confirma este escalón o elige otro.",
                )}</p>
              </div>
            )}
            <div role="radiogroup" aria-label={t("Degrau do STEPS", "STEPS step", "Escalón del STEPS")} className="space-y-1.5">
              {STEPS_STEPS.map((def, i) => option(def, i + 1))}
              {option(STEPS_MAINTENANCE, null)}
            </div>

            {selected && (
              <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-2.5" data-testid="steps-confirm-box">
                <p className="text-xs text-foreground">
                  {t("O paciente verá", "The patient will see", "El paciente verá")}: <span className="font-semibold">{stepsPatientLabel(selected, lang)}</span>
                </p>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" className="h-8 rounded-xl text-xs" disabled={saving !== null || unchanged} onClick={confirm} data-testid="steps-confirm">
                    {saving === "step" ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <CheckCircle2 className="mr-1 h-3 w-3" />}
                    {t("Confirmar degrau", "Confirm step", "Confirmar escalón")}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="h-8 rounded-xl text-xs" disabled={saving !== null} onClick={() => setSelected(null)}>
                    {t("Cancelar", "Cancel", "Cancelar")}
                  </Button>
                  {unchanged && <span className="text-[11px] text-muted-foreground">{t("Já é o degrau atual.", "Already the current step.", "Ya es el escalón actual.")}</span>}
                </div>
              </div>
            )}

            {planId && !loaded.discharged && (
              <div className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-2.5">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{DISCHARGE_PHASE.name}</p>
                    <p className="text-[11px] text-muted-foreground">{t(DISCHARGE_PHASE.goal, "Criteria met — treatment cycle closure", "Criterios cumplidos — cierre del ciclo de tratamiento")}</p>
                  </div>
                </div>
                {confirmingDischarge ? (
                  <div className="flex items-center gap-2">
                    <Button type="button" size="sm" className="h-7 rounded-xl text-[11px]" disabled={saving !== null} onClick={discharge}>
                      {saving === "discharge" ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <CheckCircle2 className="mr-1 h-3 w-3" />}
                      {t("Confirmar alta", "Confirm discharge", "Confirmar alta")}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="h-7 rounded-xl text-[11px]" disabled={saving !== null} onClick={() => setConfirmingDischarge(false)}>
                      {t("Cancelar", "Cancel", "Cancelar")}
                    </Button>
                  </div>
                ) : (
                  <Button type="button" size="sm" variant="outline" className="h-7 rounded-xl text-[11px]" disabled={saving !== null} onClick={() => setConfirmingDischarge(true)}>
                    <GraduationCap className="mr-1 h-3 w-3" />
                    {t("Registrar alta e encerrar", "Record discharge and close", "Registrar alta y cerrar")}
                  </Button>
                )}
              </div>
            )}
            {loaded.discharged && (
              <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-2.5 text-xs text-foreground">
                {t("Alta registrada. Confirmar um degrau volta a tratar o paciente.", "Discharge recorded. Confirming a step resumes care.", "Alta registrada. Confirmar un escalón retoma el tratamiento.")}
              </p>
            )}

            {loaded.history.length > 0 && (
              <details className="rounded-lg border border-border/60 p-2.5 text-xs" data-testid="steps-history">
                <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-foreground">
                  <History className="h-3.5 w-3.5 text-muted-foreground" />
                  {t("Histórico de mudanças", "Change history", "Historial de cambios")} ({loaded.history.length})
                </summary>
                <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto overscroll-contain pr-1">{loaded.history.map(historyLine)}</ul>
                <p className="mt-1.5 text-[10px] text-muted-foreground">{t("Visível só para a equipe que atende.", "Visible only to the care team.", "Visible solo para el equipo que atiende.")}</p>
              </details>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PhaseQuickChangeDialog;
