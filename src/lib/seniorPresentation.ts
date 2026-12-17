/**
 * Módulo 60+ — o que a tela do prontuário e os PDFs mostram. Uma só montagem
 * (medidas, antes e depois, síntese por domínio) para os dois nunca divergirem.
 */
import { BALANCE_STAGES, answersWithExam, cleanExam, readSeniorExam, referenceValue, seniorScores, orthostaticResult, suggestsOrthostaticBp, type SeniorReference } from "@/lib/seniorModule";
import { balanceReading, gripFacts, medicationList } from "@/lib/assessmentFacts";
import {
  domainSynthesis, seniorAnswersOf, seniorComparison, seniorMeasures,
  type DomainStatus, type SeniorReport, type SeniorMeasure, type SeniorMeasureId, type Trend,
} from "@/lib/seniorSynthesis";
import type { SeniorDomain } from "@/lib/seniorModule";
import { hasSeniorMeasure, recordReferences } from "@/lib/seniorSynthesis";
import { knownSex, type KnownSex } from "@/lib/patientSex";
import { respondentLabel } from "@/constants/seniorModuleTexts";
import {
  DOMAIN_LABELS, MEASURE_LABELS, NOT_DONE_OPTIONS, RECORD, balanceStageLabel, examSignalText, formatNumber, linkSignalText, tri,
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
  /** Equilíbrio: as outras posições registradas, por extenso. */
  detail?: string;
  /** Equilíbrio: o que ficou sem testar e limita a leitura. */
  note?: string;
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
  if (id === "balance") return `${v} s`;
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
      label: m.id === "balance" && m.stage ? `${tri(MEASURE_LABELS[m.id], lang)} · ${balanceStageLabel(m.stage, lang)}` : tri(MEASURE_LABELS[m.id], lang),
      measured: m.value != null,
      value: m.value != null
        ? measureValueText(m.id, m.value, lang)
        : m.notDone ? fill(tri(RECORD.notDone, lang), { m: tri(NOT_DONE_OPTIONS[m.notDone], lang).toLowerCase() }) : tri(RECORD.notMeasured, lang),
      attention: m.attention,
      reference: referenceText(m, lang),
      ...(m.id === "balance" && (m.positions || []).length > 1
        ? { detail: m.positions!.filter((p) => p.stage !== m.stage).map((p) => `${balanceStageLabel(p.stage, lang)} ${formatNumber(p.seconds, lang)} s`).join(" · ") }
        : {}),
      ...(m.id === "balance" && m.value != null && !(m.positions || []).some((p) => p.stage === "tandem") ? { note: tri(RECORD.tandemNotTested, lang) } : {}),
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
  const T = (pt: string, en: string, es: string) => lang === "pt" ? pt : lang === "es" ? es : en;
  const refs = recordReferences(anamnesis);
  const exam = readSeniorExam(anamnesis);
  const threshold = referenceValue(refs, "tandem_s");
  const balanceState = balanceReading(exam.balance, threshold);
  const rows = view.measures.filter(m => m.id !== "balance" && (m.measured || m.value !== tri(RECORD.notMeasured, lang))).map(m => ({
    label: m.label, value: pdfSafe(m.value, lang), reference: m.measured ? pdfSafe(m.reference, lang) : "",
    reading: !m.measured || !m.reference ? "" : tri(m.attention ? RECORD.attentionShort : RECORD.withinRef, lang), attention: m.attention,
  }));
  const balance = cleanExam(exam).balance;
  const balanceTitle = T("Equilíbrio", "Balance", "Equilibrio");
  if (balance?.notDone) {
    rows.push({ label: tri(MEASURE_LABELS.balance, lang), value: fill(tri(RECORD.notDone, lang), { m: tri(NOT_DONE_OPTIONS[balance.notDone], lang).toLowerCase() }), reference: "", reading: "", attention: false });
  } else if (balance) {
    // Só as posições testadas; cada uma lida por si. Sem tandem, uma linha diz que ele não foi testado, sem concluir nada.
    for (const stage of BALANCE_STAGES) {
      const n = balance[stage];
      if (typeof n !== "number") continue;
      const steadi = stage !== "oneLeg";
      const below = steadi && n < threshold;
      rows.push({ label: `${balanceTitle} · ${balanceStageLabel(stage, lang)}`, value: `${formatNumber(n, lang)} s`, reference: steadi ? `${threshold} s` : "", reading: steadi ? below ? tri(RECORD.attentionShort, lang) : fill(tri(RECORD.balanceHeld, lang), { v: formatNumber(n, lang) }) : "", attention: below });
    }
    if (balanceState === "incomplete") rows.push({ label: `${balanceTitle} · ${balanceStageLabel("tandem", lang)}`, value: tri(RECORD.notTested, lang), reference: "", reading: "", attention: false });
  }
  const bp = (v: { sys?: number | null; dia?: number | null } | undefined) => v?.sys != null && v.dia != null ? `${v.sys}/${v.dia} mmHg` : T("Sem registro", "Not recorded", "Sin registro");
  const ortho = orthostaticResult(exam, refs);
  if (ortho.measured || exam.lyingBp || exam.standing1Bp || exam.standing3Bp || suggestsOrthostaticBp(answersWithExam(answers, exam))) {
    rows.push({ label: T("PA deitado e em pé", "Lying / standing BP", "PA acostado y de pie"), value: [exam.lyingBp || exam.standing1Bp || exam.standing3Bp ? `${T("Deitado", "Lying", "Acostado")}: ${bp(exam.lyingBp)}; 1 min: ${bp(exam.standing1Bp)}${exam.standing3Bp ? `; 3 min: ${bp(exam.standing3Bp)}` : ""}` : T("Não realizada", "Not performed", "No realizada"), exam.orthoSymptoms ? T("Com sintomas", "With symptoms", "Con síntomas") : ""].filter(Boolean).join("; "), reference: `${T("Queda", "Drop", "Descenso")} ${referenceValue(refs, "ortho_systolic_drop")}/${referenceValue(refs, "ortho_diastolic_drop")} mmHg`, reading: ortho.positive || exam.orthoSymptoms ? tri(RECORD.attentionShort, lang) : ortho.measured ? T("Sem queda pressórica pelo critério", "No BP drop meeting criterion", "Sin descenso según criterio") : "", attention: ortho.positive || !!exam.orthoSymptoms });
  }
  const meds = medicationList(anamnesis.medications || anamnesis.continuousMedications);
  const domains = view.domains.filter(d => d.status !== "unassessed").map(d => ({ label: d.label, text: pdfSafe(d.details.length ? d.details.join("; ") : d.statusText, lang), attention: d.status === "attention" }));
  if (meds.length >= referenceValue(refs, "polypharmacy_min")) {
    const text = T(`Polifarmácia (${meds.length} medicamentos listados)`, `Polypharmacy (${meds.length} listed medicines)`, `Polifarmacia (${meds.length} medicamentos enumerados)`);
    const domain = domains.find(d => d.label === tri(DOMAIN_LABELS.meds, lang));
    if (domain) { domain.text = `${domain.text}; ${text}`; domain.attention = true; }
    else domains.push({ label: tri(DOMAIN_LABELS.meds, lang), text, attention: true });
  }
  const history = String(anamnesis.history || "");
  if (answers?.hearing === "no" && !exam.consult?.hearing && /zumbido|t[ií]mpan|tinnitus/i.test(history)) {
    const d = domains.find(d => d.label === tri(DOMAIN_LABELS.senses, lang));
    if (d) d.text = T("Sem dificuldade auditiva relatada no link; a anamnese registra queixa auditiva. Conciliar em consulta.", "No hearing difficulty reported in the link; hearing concerns appear in the history. Reconcile at consultation.", "Sin dificultad auditiva referida en el enlace; la anamnesis registra una queja auditiva. Conciliar en consulta.");
  }
  return {
    title: tri(RECORD.pdfTitle, lang),
    linkLine: who && day ? fill(tri(RECORD.linkLine, lang), { d: day, w: who.toLowerCase() }) : "",
    columns: [tri(RECORD.colTest, lang), tri(RECORD.colResult, lang), tri(RECORD.colReference, lang), tri(RECORD.colReading, lang)],
    rows,
    synthesisTitle: tri(RECORD.synthesis, lang),
    domains,
    note: tri(RECORD.pdfNote, lang),
  };
}

/** Descriptive page-one facts, never a replacement for the professional's saved hypothesis. */
export function seniorFrontPage(anamnesis: any, lang: SeniorLang, patientSex?: unknown) {
  const T = (pt: string, en: string, es: string) => lang === "pt" ? pt : lang === "es" ? es : en;
  const refs = recordReferences(anamnesis);
  const answers = answersWithExam(seniorAnswersOf(anamnesis), readSeniorExam(anamnesis));
  const measures = seniorMeasures(anamnesis, { refs, sex: recordSex(anamnesis, patientSex) });
  const falls = answers.falls12m === "4_plus" ? "4+" : answers.falls12m === "1_3" ? "1–3" : answers.falls12m === "none" ? "0" : null;
  const indicators = measures.filter(m => m.id !== "balance" && m.value != null).map(m => ({ key: m.id, label: tri(MEASURE_LABELS[m.id], lang), value: formatNumber(m.value!, lang), suffix: m.id === "sarcf" ? "/10" : UNIT[m.id].trim(), note: pdfSafe(referenceText(m, lang), lang) }));
  if (falls != null) indicators.unshift({ key: "falls" as SeniorMeasureId, label: T("Quedas no ano", "Falls in past year", "Caídas en el año"), value: falls, suffix: "", note: T("Relato dos últimos 12 meses", "Past 12 months, reported", "Relato de últimos 12 meses") });
  const score = seniorScores(answers, refs);
  const summary = [
    score.steadi.positive ? T(`Rastreio de quedas positivo${falls ? ` (${falls} no ano)` : ""}`, `Positive falls screen${falls ? ` (${falls} in past year)` : ""}`, `Cribado de caídas positivo${falls ? ` (${falls} en el año)` : ""}`) : falls != null ? T(`Quedas no ano: ${falls}`, `Falls in past year: ${falls}`, `Caídas en el año: ${falls}`) : "",
    measures.some(m => m.id === "grip" && m.attention) ? T("Preensão abaixo da referência", "Grip below reference", "Prensión por debajo de referencia") : "",
    measures.some(m => (m.id === "tug" || m.id === "sts5") && m.attention) ? T("Mobilidade funcional com sinais de atenção", "Functional mobility with attention signs", "Movilidad funcional con señales de atención") : "",
  ].filter(Boolean).join("; ");
  return { indicators, summary };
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
