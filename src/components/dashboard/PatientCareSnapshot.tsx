import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ClipboardList, Target } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { buildCareSnapshot, pickCareAssessment } from "@/lib/patientCareSnapshot";

interface Provider { kind: string; provider_id: string; name?: string | null }
interface Props {
  assessments: any[];
  providers: Provider[];
  /** Profissional/clínica em foco (`kind:id`); nulo usa a avaliação mais recente. */
  providerKey?: string | null;
}

/**
 * Aba Hoje do paciente acompanhado: síntese e indicadores da última avaliação liberada pela
 * equipe, os mesmos da primeira página do relatório. Sem avaliação liberada não aparece nada;
 * o que não foi medido não vira card.
 */
const PatientCareSnapshot = ({ assessments, providers, providerKey }: Props) => {
  const { language } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as "pt" | "en" | "es";
  const t = (pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);
  const snapshot = useMemo(() => buildCareSnapshot(pickCareAssessment(assessments, providerKey), lang), [assessments, providerKey, lang]);
  if (!snapshot) return null;

  const d = snapshot.date ? new Date(snapshot.date) : null;
  const when = d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString(lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US", { day: "2-digit", month: "2-digit", year: "numeric" }) : null;
  const who = providers.find((p) => `${p.kind}:${p.provider_id}` === snapshot.providerKey)?.name;
  const cols = snapshot.indicators.length >= 5 ? "lg:grid-cols-5" : snapshot.indicators.length === 4 ? "lg:grid-cols-4" : "";

  return (
    <Card data-testid="patient-care-snapshot">
      <CardContent className="py-4 space-y-3">
        <div className="flex items-start gap-2">
          <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {snapshot.senior
                ? t("Sua capacidade funcional", "Your functional capacity", "Tu capacidad funcional")
                : t("Sua última avaliação", "Your latest assessment", "Tu última evaluación")}
            </p>
            <p className="text-sm text-foreground break-words">
              {[when && t(`Avaliação de ${when}`, `Assessment of ${when}`, `Evaluación del ${when}`), who].filter(Boolean).join(" · ")
                || t("Avaliação liberada pelo seu fisioterapeuta", "Assessment released by your physiotherapist", "Evaluación liberada por tu fisioterapeuta")}
            </p>
          </div>
        </div>

        {snapshot.summary && (
          <p data-testid="patient-care-snapshot-summary" className="rounded-xl border border-primary/20 bg-primary/[0.03] px-3 py-2 text-sm leading-relaxed text-foreground">
            {snapshot.summary}
          </p>
        )}

        {snapshot.indicators.length > 0 && (
          <div className={`grid grid-cols-2 gap-2 sm:grid-cols-3 ${cols}`}>
            {snapshot.indicators.map((i) => (
              <div key={i.key} data-testid={`patient-care-indicator-${i.key}`} className="min-w-0 rounded-xl border px-2.5 py-2">
                <p className="text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">{i.label}</p>
                <p className="text-lg font-bold leading-tight text-foreground">
                  {i.value}
                  {i.suffix && <span className="text-xs font-medium text-muted-foreground"> {i.suffix}</span>}
                </p>
                {i.note && <p className="text-[11px] leading-snug text-muted-foreground">{i.note}</p>}
              </div>
            ))}
          </div>
        )}

        {snapshot.goals.length > 0 && (
          <div data-testid="patient-care-goals" className="rounded-xl border px-3 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {t("O que estamos trabalhando", "What we are working on", "En qué estamos trabajando")}
            </p>
            <ul className="mt-1.5 space-y-1.5">
              {snapshot.goals.map((g, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                  <Target className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 break-words">
                    {g.goal}
                    {g.test && !g.goal.toLowerCase().includes(g.test.toLowerCase()) && <span className="block text-xs text-muted-foreground">{t("Acompanhado por", "Followed by", "Seguimiento con")}: {g.test}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {snapshot.senior
              ? t("Resultados medidos na consulta, com a referência usada pelo serviço. Não são diagnóstico.", "Results measured at the appointment, with the reference used by the service. They are not a diagnosis.", "Resultados medidos en la consulta, con la referencia usada por el servicio. No son un diagnóstico.")
              : t("Dados registrados pelo seu fisioterapeuta nesta avaliação.", "Data recorded by your physiotherapist in this assessment.", "Datos registrados por tu fisioterapeuta en esta evaluación.")}
          </p>
          <Button asChild variant="outline" size="sm" className="shrink-0 rounded-xl">
            <Link to={`/assessment/view/${snapshot.assessmentId}`}>
              {t("Ver avaliação e relatório", "Open assessment and report", "Ver evaluación e informe")}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default PatientCareSnapshot;
