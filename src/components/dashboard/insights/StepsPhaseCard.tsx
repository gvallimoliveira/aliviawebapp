import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ArrowRightLeft, Layers, Loader2, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import InsightCardShell from "./InsightCardShell";
import PhaseQuickChangeDialog from "./PhaseQuickChangeDialog";
import { STEPS_TOTAL, isStalledStep, stepsStepLabel, stepsStepNumber, type StepsLang } from "@/lib/stepsPhase";
import { useInsightDismissals } from "./useInsightDismissals";

interface Props {
  clinicId?: string;
  professionalId?: string;
  /** Clinic owner/admin: dismissals hide the item for the whole team. */
  dismissForTeam?: boolean;
}

interface PhaseRow {
  patient_id: string;
  patient_name: string | null;
  plan_id: string;
  /** Degrau do STEPS escolhido pelo profissional: '1'..'6' ou 'maintenance'. */
  step: string;
  weeks_in_step: number;
  /** Degrau migrado automaticamente do macrociclo, aguardando confirmação. */
  needs_review: boolean;
}

const StepsPhaseCard = ({ clinicId, professionalId, dismissForTeam = false }: Props) => {
  const [rows, setRows] = useState<PhaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const { language } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as StepsLang;
  const t = (pt: string, en: string, es?: string) => (lang === "pt" ? pt : lang === "es" ? es ?? en : en);
  const { dismissed, dismiss, restoreAll } = useInsightDismissals("steps_phase", clinicId ?? professionalId, dismissForTeam);
  const visible = useMemo(() => rows.filter((r) => !dismissed.has(r.patient_id)), [rows, dismissed]);
  const [phaseTarget, setPhaseTarget] = useState<PhaseRow | null>(null);
  const dismissLabel = dismissForTeam
    ? t("Remover para toda a equipe", "Remove for the whole team", "Quitar para todo el equipo")
    : t("Remover da lista", "Remove from list", "Quitar de la lista");
  const load = useCallback(async () => {
    if (!clinicId && !professionalId) { setLoading(false); return; }
    setLoading(true);
    const { data, error } = await supabase.rpc("get_steps_step_overview" as any, {
      _clinic_id: clinicId ?? null,
      _professional_id: professionalId ?? null,
    });
    if (!error && Array.isArray(data)) setRows(data as any);
    setLoading(false);
  }, [clinicId, professionalId]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (cancelled) return;
      await load();
    })();
    return () => { cancelled = true; };
  }, [load]);
  const stalled = useMemo(() => visible.filter((r) => isStalledStep(r.step, r.weeks_in_step)), [visible]);

  const infoContent = (
    <div className="space-y-2 text-sm">
      <p className="font-semibold">{t("Como é calculado", "How it's calculated")}</p>
      <p className="text-xs text-muted-foreground leading-relaxed">
        {t(
          "Mostra o degrau do STEPS escolhido pelo profissional em cada plano ativo e há quantas semanas o paciente está nele. Quem passa de 4 semanas no mesmo degrau aparece destacado; Acompanhamento e prevenção não entra nesse alerta. \"Revisar\" marca degraus migrados automaticamente do macrociclo. Toque no paciente para mudar o degrau ou registrar a Alta sem abrir o prontuário.",
          "Shows the STEPS step chosen by the professional on each active plan and how many weeks the patient has been on it. Anyone over 4 weeks on the same step is highlighted; Follow-up and prevention never triggers this alert. \"Review\" marks steps migrated automatically from the macrocycle. Tap a patient to change the step or record Discharge without opening the record.",
          "Muestra el escalón del STEPS elegido por el profesional en cada plan activo y cuántas semanas lleva el paciente en él. Quien pasa de 4 semanas en el mismo escalón aparece destacado; Seguimiento y prevención no entra en esa alerta. \"Revisar\" marca escalones migrados automáticamente del macrociclo. Toca al paciente para cambiar el escalón o registrar el Alta sin abrir la ficha.",
        )}
      </p>
    </div>
  );

  return (
    <InsightCardShell
      id="steps-phase"
      icon={<Layers className="h-4 w-4 text-primary" />}
      title={t("Degrau do STEPS", "STEPS step", "Escalón del STEPS")}
      description={t(
        "Degrau de cada paciente em tratamento e tempo em cada um.",
        "Each patient's step in treatment and time on it.",
        "Escalón de cada paciente en tratamiento y tiempo en cada uno.",
      )}
      rightSlot={
        !loading && stalled.length > 0 ? (
          <Badge variant="outline" className="text-xs bg-amber-500/10 text-amber-700 border-amber-500/30">
            {stalled.length} {t("parado(s)", "stalled", "estancado(s)")}
          </Badge>
        ) : null
      }
      infoContent={infoContent}
    >
      {loading ? (
        <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : visible.length === 0 ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground py-2">
            {t(
              "Nenhum paciente com degrau do STEPS definido. Escolha o degrau pelo selo STEPS no topo do prontuário.",
              "No patient with a STEPS step set. Choose the step with the STEPS badge at the top of the record.",
              "Ningún paciente con escalón del STEPS definido. Elige el escalón con el sello STEPS en la parte superior de la ficha.",
            )}
          </p>
          {dismissed.size > 0 && (
            <button
              type="button"
              onClick={restoreAll}
              className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
            >
              {t(`${dismissed.size} oculto(s) · restaurar`, `${dismissed.size} hidden · restore`, `${dismissed.size} oculto(s) · restaurar`)}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="space-y-2 max-h-[384px] overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]">
            {visible.map((r) => {
              const n = stepsStepNumber(r.step);
              const pct = n ? Math.round((n / STEPS_TOTAL) * 100) : 0;
              const isStalled = isStalledStep(r.step, r.weeks_in_step);
              return (
                <div
                  key={r.patient_id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setPhaseTarget(r)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPhaseTarget(r); } }}
                  title={t("Toque para mudar o degrau ou registrar a alta", "Tap to change the step or record discharge", "Toca para cambiar el escalón o registrar el alta")}
                  className="p-3 rounded-lg border border-border/60 bg-background space-y-1.5 cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium truncate flex-1">{r.patient_name || t("Paciente", "Patient")}</p>
                    {r.needs_review && <Badge variant="outline" className="text-[10px] shrink-0 bg-amber-500/10 text-amber-700 border-amber-500/30">{t("revisar", "review", "revisar")}</Badge>}
                    <ArrowRightLeft className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <Badge
                      variant="outline"
                      className={`text-[10px] shrink-0 ${
                        isStalled
                          ? "bg-amber-500/10 text-amber-700 border-amber-500/30"
                          : "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
                      }`}
                    >
                      {r.weeks_in_step} {t("sem", "w", "sem")}
                    </Badge>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); dismiss(r.patient_id); }}
                      aria-label={dismissLabel}
                      title={dismissLabel}
                      className="shrink-0 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{stepsStepLabel(r.step, lang) ?? r.step}</p>
                  {n && (
                    <div className="flex items-center gap-2">
                      <Progress value={pct} className="h-1.5 flex-1" />
                      <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
                        {t("degrau", "step", "escalón")} {n}/{STEPS_TOTAL}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {dismissed.size > 0 && (
            <button
              type="button"
              onClick={restoreAll}
              className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
            >
              {t(`${dismissed.size} oculto(s) · restaurar`, `${dismissed.size} hidden · restore`, `${dismissed.size} oculto(s) · restaurar`)}
            </button>
          )}
        </div>
      )}
      {phaseTarget && (
        <PhaseQuickChangeDialog
          open={phaseTarget !== null}
          onOpenChange={(open) => { if (!open) setPhaseTarget(null); }}
          planId={phaseTarget.plan_id}
          patientName={phaseTarget.patient_name || t("Paciente", "Patient", "Paciente")}
          onChanged={load}
        />
      )}
    </InsightCardShell>
  );
};

export default StepsPhaseCard;
