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
  /** Paciente e família não veem escores de rastreio cognitivo e de humor nem o vocabulário do exame físico; o laudo continua completo. */
  audience?: "professional" | "patient";
}

/**
 * Módulo 60+ no resumo da avaliação (profissional, paciente e família): os mesmos
 * indicadores, medidas e síntese por domínio que o laudo imprime, lidos das mesmas
 * funções. Domínio sem dado não aparece; sinal de atenção com ícone neutro.
 */
export default function SeniorSummarySection({ anamnesis, language, patientSex, priorReport, audience = "patient" }: Props) {
  if (!hasSeniorModule(anamnesis)) return null;
  const lang: SeniorLang = language === "pt" ? "pt" : language === "es" ? "es" : "en";
  const front = seniorFrontPage(anamnesis, lang, patientSex);
  const full = seniorReportSection(anamnesis, lang, patientSex, priorReport);
  const clinical = audience === "professional";
  const keep = <T extends { clinicalOnly?: boolean }>(list: T[]) => (clinical ? list : list.filter((item) => !item.clinicalOnly));
  const section = { ...full, domains: keep(full.domains), exam: { ...full.exam, rows: keep(full.exam.rows), notes: keep(full.exam.notes) } };
  if (!front.indicators.length && !section.rows.length && !section.domains.length && !section.exam.rows.length && !section.exam.notes.length && !section.rooms.items.length) return null;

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

      {(section.exam.rows.length > 0 || section.exam.notes.length > 0) && (
        <div className="space-y-1.5" data-testid="senior-summary-exam">
          <p className="text-xs font-semibold text-foreground">{clinical ? section.exam.title : section.exam.rows[0]?.label}</p>
          <ul className="rounded-xl border divide-y overflow-hidden">
            {section.exam.rows.map((r) => (
              <li key={r.label} className="px-3 py-2 text-xs">
                {clinical && <span className="block text-muted-foreground">{r.label}</span>}
                <span className="font-medium text-foreground break-words">{r.value}</span>
                {(r.reading || (clinical && r.reference)) && <span className="block text-[11px] text-muted-foreground">{[r.reading, clinical ? r.reference : ""].filter(Boolean).join(" · ")}</span>}
              </li>
            ))}
            {section.exam.notes.map((n) => (
              <li key={n.label} className="px-3 py-2 text-xs">
                <span className="block text-muted-foreground">{n.label}</span>
                <span className="leading-relaxed text-foreground break-words">{n.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {section.rooms.items.length > 0 && (
        <div className="space-y-1.5" data-testid="senior-summary-rooms">
          <p className="text-xs font-semibold text-foreground">{clinical ? section.rooms.title : section.rooms.patientTitle}</p>
          <ul className="rounded-xl border divide-y overflow-hidden">
            {section.rooms.items.map((room) => (
              <li key={room.label} className="px-3 py-2 text-xs">
                <span className="block font-medium text-foreground">{room.label}</span>
                <span className="leading-relaxed text-muted-foreground break-words">{room.text}</span>
              </li>
            ))}
          </ul>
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
                <span className="text-muted-foreground leading-relaxed">{clinical ? d.text : d.patientText ?? d.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground leading-relaxed">{section.note}</p>
    </section>
  );
}
