import { useEffect, useState } from "react";
import { Route } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { patientStepsView, type PatientStepsRow, type PatientStepsView, type StepsLang } from "@/lib/stepsPhase";

interface Provider { kind: string; provider_id: string; name?: string | null }
interface Props {
  providers: Provider[];
  /** Profissional/clínica em foco (`kind:id`); nulo mostra todos. */
  providerKey?: string | null;
}

/**
 * "Minha fase do tratamento": mostra ao paciente acompanhado a fase que o
 * profissional marcou. Sem marcação não aparece nada — a fase nunca é deduzida.
 */
const PatientStepsPhaseCard = ({ providers, providerKey }: Props) => {
  const { language } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as StepsLang;
  const t = (pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);
  const [rows, setRows] = useState<PatientStepsRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    (supabase.rpc as any)("get_my_steps_phases").then(({ data, error }: any) => {
      // Falha de leitura não vira "sem fase": o card apenas não aparece.
      if (!cancelled && !error) setRows(Array.isArray(data) ? data : []);
    });
    return () => { cancelled = true; };
  }, []);

  const views = rows
    .map((r) => patientStepsView(r, lang))
    .filter((v): v is PatientStepsView => !!v && (!providerKey || v.key === providerKey));
  if (views.length === 0) return null;

  return (
    <div className="space-y-2" data-testid="patient-steps-phase">
      {views.map((v) => {
        const providerName = providers.find((p) => `${p.kind}:${p.provider_id}` === v.key)?.name;
        return (
          <Card key={v.key} className="border-primary/30 bg-primary/5">
            <CardContent className="py-3 space-y-2">
              <div className="flex items-start gap-2">
                <Route className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {t("Fase do seu tratamento", "Your treatment phase", "Fase de tu tratamiento")}
                    {v.position && v.total ? ` · ${v.position}/${v.total}` : ""}
                  </p>
                  <p className="text-base font-semibold leading-snug text-foreground">{v.title}</p>
                </div>
              </div>
              {v.position && v.total ? (
                <div className="flex gap-1" aria-hidden="true">
                  {Array.from({ length: v.total }, (_, i) => (
                    <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < v.position! ? "bg-primary" : "bg-primary/15")} />
                  ))}
                </div>
              ) : null}
              {v.focus && <p className="text-xs text-muted-foreground">{v.focus}</p>}
              <p className="text-[11px] text-muted-foreground">
                {providerName
                  ? t(`Definida por ${providerName}.`, `Set by ${providerName}.`, `Definida por ${providerName}.`)
                  : t("Definida por quem acompanha você.", "Set by your care provider.", "Definida por quien te acompaña.")}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default PatientStepsPhaseCard;
