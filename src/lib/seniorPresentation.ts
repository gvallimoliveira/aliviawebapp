/**
 * Módulo 60+ — o que a tela do prontuário e os PDFs mostram. Uma só montagem
 * (medidas, antes e depois, síntese por domínio) para os dois nunca divergirem.
 */
import { answersWithExam, cleanExam, readSeniorExam, type SeniorReference } from "@/lib/seniorModule";
import {
  domainSynthesis, seniorAnswersOf, seniorComparison, seniorMeasures,
  type DomainStatus, type SeniorReport, type SeniorMeasure, type SeniorMeasureId, type Trend,
} from "@/lib/seniorSynthesis";
import type { SeniorDomain } from "@/lib/seniorModule";
import { hasSeniorMeasure, recordReferences } from "@/lib/seniorSynthesis";
import { knownSex, type KnownSex } from "@/lib/patientSex";
import { respondentLabel } from "@/constants/seniorModuleTexts";
import {
  DOMAIN_LABELS, MEASURE_LABELS, NOT_DONE_OPTIONS, RECORD, examSignalText, formatNumber, linkSignalText, tri,
  type SeniorLang,
} from "@/constants/seniorModuleTexts";

export interface SeniorViewMeasure {
  id: SeniorMeasureId;
  label: string;
  /** Resultado com unidade; "não medido" ou "não realizado (motivo)" quando não há valor. */
  value: string;
  measured: boolean;
  attention: boolean;
  reference: string;
  before?: string;
  change?: string;
  trend?: Trend | null;
}
export interface SeniorViewDomain {
  domain: SeniorDomain;
  label: string;
  status: DomainStatus;
  statusText: string;
  details: string[];
  /** Há sinal de atenção, medido hoje ou vindo do último relato. */
  hasSignals: boolean;
}
export interface SeniorView {
  measures: SeniorViewMeasure[];
  domains: SeniorViewDomain[];
  hasMeasures: boolean;
  hasComparison: boolean;
}

const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replace(`{${key}}`, String(value)), text);

const UNIT: Record<SeniorMeasureId, string> = { tug: " s", sts5: " s", balance: " s", grip: " kgf", sarcf: "" };

export function measureValueText(id: SeniorMeasureId, value: number | null, lang: SeniorLang): string {
  if (value == null) return "";
  const v = formatNumber(value, lang);
  if (id === "balance") return fill(tri(RECORD.ofTotal, lang), { v, t: "40 s" });
  if (id === "sarcf") return fill(tri(RECORD.ofTotal, lang), { v, t: "10" });
  return `${v}${UNIT[id]}`;
}

function referenceText(m: SeniorMeasure, lang: SeniorLang): string {
  if (m.reference == null) return "";
  const r = formatNumber(m.reference, lang);
  switch (m.id) {
    case "tug": return `< ${r} s`;
    case "sts5": return `≤ ${r} s`;
    case "balance": return fill(tri(RECORD.refPerStage, lang), { r });
    case "grip": return `≥ ${r} kgf`;
    case "sarcf": return `< ${r}`;
  }
}

function changeText(id: SeniorMeasureId, delta: number | null, trend: Trend | null, lang: SeniorLang): string {
  if (delta == null || !trend) return "";
  if (trend === "same") return tri(RECORD.same, lang);
  const amount = `${delta > 0 ? "+" : "−"}${formatNumber(Math.abs(delta), lang)}${UNIT[id]}`;
  return `${amount} (${tri(RECORD[trend], lang)})`;
}

export function seniorView(anamnesis: any, opts: {
  lang: SeniorLang;
  refs: SeniorReference[];
  sex?: "female" | "male";
  /** Avaliação anterior com medidas, para o antes e depois. */
  previousAnamnesis?: any;
  /** Último relato do link, para os domínios que esta avaliação não registrou. */
  priorReport?: SeniorReport | null;
  /** Data curta (dia/mês) no resumo da tela; os PDFs usam a data completa. */
  shortDates?: boolean;
}): SeniorView {
  const { lang, refs, sex } = opts;
  const ctx = { refs, sex, priorReport: opts.priorReport };
  const locale = lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US";
  const fullDay = (iso: string) => new Date(iso).toLocaleDateString(locale);
  const rowDay = (iso: string) => (opts.shortDates ? new Date(iso).toLocaleDateString(locale, { day: "2-digit", month: "2-digit" }) : fullDay(iso));
  const measures = seniorMeasures(anamnesis, ctx);
  const comparison = opts.previousAnamnesis ? seniorComparison(opts.previousAnamnesis, anamnesis, ctx) : null;
  const exam = cleanExam(readSeniorExam(anamnesis));
  const answers = answersWithExam(seniorAnswersOf(anamnesis), exam);
  const environment = exam.environment || [];
  const view: SeniorViewMeasure[] = measures.map((m, i) => {
    const row = comparison?.[i];
    return {
      id: m.id,
      label: tri(MEASURE_LABELS[m.id], lang),
      measured: m.value != null,
      value: m.value != null
        ? measureValueText(m.id, m.value, lang)
        : m.notDone ? fill(tri(RECORD.notDone, lang), { m: tri(NOT_DONE_OPTIONS[m.notDone], lang).toLowerCase() }) : tri(RECORD.notMeasured, lang),
      attention: m.attention,
      reference: referenceText(m, lang),
      ...(row && row.before != null ? { before: measureValueText(m.id, row.before, lang) } : {}),
      ...(row && row.trend ? { change: changeText(m.id, row.delta, row.trend, lang), trend: row.trend } : {}),
    };
  });
  const domains: SeniorViewDomain[] = domainSynthesis(anamnesis, ctx).map((row) => {
    const reported = row.reportedAt && opts.priorReport
      ? row.reported.map((s) => fill(tri(RECORD.reportedDetail, lang), { t: linkSignalText(s.id, opts.priorReport!.answers, refs, lang), d: fullDay(row.reportedAt!) }))
      : [];
    if (row.status === "reported" && row.reportedAt) {
      const n = reported.length;
      return {
        domain: row.domain,
        label: tri(DOMAIN_LABELS[row.domain], lang),
        status: row.status,
        statusText: fill(tri(n === 0 ? RECORD.reportedClear : n === 1 ? RECORD.reportedOne : RECORD.reportedMany, lang), { n, d: rowDay(row.reportedAt) }),
        details: reported,
        hasSignals: n > 0,
      };
    }
    const today = row.link.length + row.exam.length;
    const details = [
      ...row.link.map((s) => linkSignalText(s.id, answers, refs, lang)),
      ...row.exam.map((s) => examSignalText(s, lang, environment)),
      ...reported,
    ];
    return {
      domain: row.domain,
      label: tri(DOMAIN_LABELS[row.domain], lang),
      status: row.status,
      statusText: row.status === "attention"
        ? today === 1 ? tri(RECORD.attentionOne, lang) : fill(tri(RECORD.attentionMany, lang), { n: today })
        : tri(row.status === "clear" ? RECORD.clear : RECORD.unassessed, lang),
      details,
      hasSignals: details.length > 0,
    };
  });
  return {
    measures: view,
    domains,
    hasMeasures: view.some((m) => m.measured),
    hasComparison: view.some((m) => !!m.change),
  };
}

/** Sexo usado nas referências: o da avaliação, o gravado com a Parte B ou o do cadastro. */
export const recordSex = (anamnesis: any, fallback?: unknown): KnownSex | undefined =>
  knownSex(anamnesis?.sex) || knownSex(anamnesis?.senior?.sex) || knownSex(fallback);

/** A fonte dos PDFs não tem ≤, ≥ nem o sinal de menos tipográfico: os limites saem por extenso. */
const PDF_WORDS: Record<SeniorLang, { gte: string; lte: string }> = {
  pt: { gte: "a partir de", lte: "até" },
  en: { gte: "at least", lte: "up to" },
  es: { gte: "desde", lte: "hasta" },
};
export const pdfSafe = (text: string, lang: SeniorLang = "pt"): string =>
  text.replace(/−/g, "-").replace(/≥/g, PDF_WORDS[lang].gte).replace(/≤/g, PDF_WORDS[lang].lte).replace(/₂/g, "2").replace(/→/g, "-");

export interface SeniorReportSection {
  title: string;
  linkLine: string;
  columns: [string, string, string, string];
  rows: Array<{ label: string; value: string; reference: string; reading: string; attention: boolean }>;
  synthesisTitle: string;
  domains: Array<{ label: string; text: string; attention: boolean }>;
  note: string;
}

/** Seção "Mobilidade e prevenção de quedas" do laudo: mesmas medidas e síntese do painel do prontuário. */
export function seniorReportSection(anamnesis: any, lang: SeniorLang, patientSex?: unknown, priorReport?: SeniorReport | null): SeniorReportSection {
  const view = seniorView(anamnesis, { lang, refs: recordReferences(anamnesis), sex: recordSex(anamnesis, patientSex), priorReport });
  const answers = seniorAnswersOf(anamnesis);
  const completedAt = anamnesis?.senior?.completedAt || anamnesis?.patientSnapshot?.senior?.completedAt;
  const who = answers ? respondentLabel(answers, lang) : "";
  const day = completedAt ? new Date(completedAt).toLocaleDateString(lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US") : "";
  return {
    title: tri(RECORD.pdfTitle, lang),
    linkLine: who && day ? fill(tri(RECORD.linkLine, lang), { d: day, w: who.toLowerCase() }) : "",
    columns: [tri(RECORD.colTest, lang), tri(RECORD.colResult, lang), tri(RECORD.colReference, lang), tri(RECORD.colReading, lang)],
    rows: view.measures
      .filter((m) => m.measured || m.value !== tri(RECORD.notMeasured, lang))
      .map((m) => ({
        label: m.label,
        value: pdfSafe(m.value, lang),
        reference: m.measured ? pdfSafe(m.reference, lang) : "",
        reading: !m.measured || !m.reference ? "" : tri(m.attention ? RECORD.attentionShort : RECORD.withinRef, lang),
        attention: m.attention,
      })),
    synthesisTitle: tri(RECORD.synthesis, lang),
    domains: view.domains.map((d) => ({
      label: d.label,
      text: pdfSafe(d.details.length ? d.details.join("; ") : d.statusText, lang),
      attention: d.status === "attention",
    })),
    note: tri(RECORD.pdfNote, lang),
  };
}

export interface SeniorEvolutionSection {
  title: string;
  columns: [string, string, string, string];
  rows: Array<{ label: string; before: string; after: string; change: string }>;
}

/** Antes e depois para o relatório de evolução: primeira e última avaliação com medidas do módulo. `list` cronológica. */
export function seniorEvolutionSection(
  list: Array<{ created_at?: string; anamnesis_data?: any; archived_at?: string | null }> | null | undefined,
  lang: SeniorLang,
  patientSex?: unknown,
): SeniorEvolutionSection | null {
  const withMeasures = (list || []).filter((a) => !a.archived_at && hasSeniorMeasure(a.anamnesis_data));
  if (withMeasures.length < 2) return null;
  const first = withMeasures[0];
  const last = withMeasures[withMeasures.length - 1];
  const view = seniorView(last.anamnesis_data, {
    lang,
    refs: recordReferences(last.anamnesis_data),
    sex: recordSex(last.anamnesis_data, patientSex),
    previousAnamnesis: first.anamnesis_data,
  });
  const rows = view.measures.filter((m) => m.before && m.measured).map((m) => ({
    label: m.label, before: pdfSafe(m.before!, lang), after: pdfSafe(m.value, lang), change: pdfSafe(m.change || "", lang),
  }));
  if (!rows.length) return null;
  const locale = lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US";
  const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(locale) : "");
  return {
    title: tri(RECORD.evolutionTitle, lang),
    columns: [
      tri(RECORD.colTest, lang),
      fill(tri(RECORD.colBefore, lang), { d: day(first.created_at) }),
      fill(tri(RECORD.colAfter, lang), { d: day(last.created_at) }),
      tri(RECORD.colChange, lang),
    ],
    rows,
  };
}
