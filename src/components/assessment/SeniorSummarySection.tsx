import { Info, PersonStanding } from "lucide-react";
import { hasSeniorModule, type SeniorReport } from "@/lib/seniorSynthesis";
import { seniorFrontPage, seniorReportSection } from "@/lib/seniorPresentation";
import type { SeniorLang } from "@/constants/seniorModuleTexts";
import { cn } from "@/lib/utils";

interface Props {
  anamnesis: any;
  language: string;
  patientSex?: unknown;
  /** Último relato do link antes desta avaliação, quando quem abre tem o histórico. */
  priorReport?: SeniorReport | null;
}

/**
 * Módulo 60+ no resumo da avaliação (profissional, paciente e família): os mesmos
 * indicadores, medidas e síntese por domínio que o laudo imprime, lidos das mesmas
 * funções. Domínio sem dado não aparece; sinal de atenção com ícone neutro.
 */
export default function SeniorSummarySection({ anamnesis, language, patientSex, priorReport }: Props) {
  if (!hasSeniorModule(anamnesis)) return null;
  const lang: SeniorLang = language === "pt" ? "pt" : language === "es" ? "es" : "en";
  const front = seniorFrontPage(anamnesis, lang, patientSex);
  const section = seniorReportSection(anamnesis, lang, patientSex, priorReport);
  if (!front.indicators.length && !section.rows.length && !section.domains.length) return null;

  return (
    <section className="space-y-3" data-testid="senior-summary-section">
      <div>
        <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <PersonStanding className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          {section.title}
        </h4>
        {section.linkLine && <p className="mt-0.5 text-[11px] text-muted-foreground">{section.linkLine}</p>}
      </div>

      {front.indicators.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {front.indicators.map((i) => (
            <div key={i.key} data-testid={`senior-summary-indicator-${i.key}`} className="min-w-0 rounded-xl border p-3 text-center">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{i.label}</p>
              <p className="text-xl font-bold text-foreground">
                {i.value}
                {i.suffix && <span className="text-xs font-medium text-muted-foreground"> {i.suffix}</span>}
              </p>
              {i.note && <p className="text-[11px] leading-snug text-muted-foreground">{i.note}</p>}
            </div>
          ))}
        </div>
      )}

      {front.summary && (
        <p className="rounded-xl border border-primary/20 bg-primary/[0.03] px-3 py-2 text-xs leading-relaxed text-foreground">{front.summary}</p>
      )}

      {section.rows.length > 0 && (
        <div className="rounded-xl border divide-y overflow-hidden">
          {section.rows.map((r) => (
            <div key={r.label} className="px-3 py-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="text-xs text-muted-foreground basis-full sm:basis-40 sm:shrink-0">{r.label}</span>
              <span className="text-xs font-medium text-foreground min-w-0 flex-1 break-words">{r.value}</span>
              {(r.reading || r.reference) && (
                <span className={cn("text-[11px] text-right basis-full sm:basis-auto flex items-center gap-1 sm:justify-end", r.attention ? "font-medium text-primary" : "text-muted-foreground")}>
                  {r.attention && <Info className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  {[r.reading, r.reference && `${section.columns[2].toLowerCase()}: ${r.reference}`].filter(Boolean).join(" · ")}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {section.domains.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-foreground">{section.synthesisTitle}</p>
          <ul className="rounded-xl border divide-y overflow-hidden">
            {section.domains.map((d) => (
              <li key={d.label} data-testid="senior-summary-domain" className="px-3 py-2 text-xs">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  {d.attention && <Info className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />}
                  {d.label}
                </span>
                <span className="text-muted-foreground leading-relaxed">{d.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground leading-relaxed">{section.note}</p>
    </section>
  );
}
