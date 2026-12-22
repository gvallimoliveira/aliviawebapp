/**
 * Módulo 60+ — leitura do prontuário: etiqueta, medidas, síntese por domínio e
 * antes e depois. Só funções puras sobre o que está gravado na avaliação;
 * o texto fica em `seniorPresentation.ts`.
 */
import {
  BALANCE_STAGES, SENIOR_REFERENCE_DEFAULTS, answersWithExam, cleanExam, examHasContent, examSignals,
  gripFromStrengthRows, linkSignals, readSeniorExam, readSeniorRecord, referenceValue, resolveReferences, seniorScores,
  type BalanceStage, type ExamSignal, type NotDoneReason, type SeniorAnswers, type SeniorDomain, type SeniorExam,
  type SeniorReference, type SeniorReferenceOverrides, type SeniorSignal,
} from "@/lib/seniorModule";
import { balanceReading } from "@/lib/assessmentFacts";
import { KATZ_DEF, LAWTON_DEF, instrumentScore } from "@/lib/seniorInstruments";

export const SENIOR_DOMAINS: SeniorDomain[] = [
  "falls", "muscle", "meds", "autonomy", "senses", "nutrition", "environment", "frailty", "mood",
];

/** Respostas do relato 60+ desta avaliação (na própria avaliação ou no retrato guardado na continuação). */
export const seniorAnswersOf = (anamnesis: any): SeniorAnswers | null => {
  const record = readSeniorRecord(anamnesis) || readSeniorRecord(anamnesis?.patientSnapshot);
  return record && Object.keys(record.answers || {}).length ? record.answers : null;
};

export const hasSeniorModule = (anamnesis: any): boolean =>
  !!seniorAnswersOf(anamnesis) || examHasContent(readSeniorExam(anamnesis));

/** Etiqueta "60+": o paciente tem relato ou avaliação presencial do módulo em alguma avaliação não arquivada. */
export const isSeniorTagged = (assessments: Array<{ anamnesis_data?: any; archived_at?: string | null }> | null | undefined): boolean =>
  (assessments || []).some((a) => !a?.archived_at && hasSeniorModule(a?.anamnesis_data));

/** Cortes do laudo: os que valiam quando a Parte B foi salva; sem isso, os atuais do consultório. */
export function recordReferences(anamnesis: any, live?: SeniorReferenceOverrides | null): SeniorReference[] {
  const stored = anamnesis?.senior?.refOverrides;
  return resolveReferences(stored && typeof stored === "object" ? stored : live ?? null);
}

export type SeniorMeasureId = "tug" | "sts5" | "balance" | "grip" | "sarcf";
export const SENIOR_MEASURES: SeniorMeasureId[] = ["tug", "sts5", "balance", "grip", "sarcf"];
/** Menor é melhor em tempo e SARC-F; maior é melhor em equilíbrio e preensão. */
const LOWER_IS_BETTER: Record<SeniorMeasureId, boolean> = { tug: true, sts5: true, balance: false, grip: false, sarcf: true };

export interface SeniorMeasure {
  id: SeniorMeasureId;
  value: number | null;
  notDone?: NotDoneReason;
  attention: boolean;
  reference: number | null;
  /** Equilíbrio: posição que decide a leitura (a que não chegou à referência, o tandem ou a mais avançada registrada). */
  stage?: BalanceStage;
  /** Equilíbrio: todas as posições registradas, na ordem do teste. */
  positions?: Array<{ stage: BalanceStage; seconds: number }>;
  /** Equilíbrio: há posições registradas, nenhuma abaixo da referência e o tandem não foi testado. */
  partial?: boolean;
}

/** Último relato do link anterior à avaliação em leitura, com a data em que foi respondido. */
export interface SeniorReport { answers: SeniorAnswers; date: string }

export interface SeniorContext {
  refs?: SeniorReference[];
  sex?: "female" | "male";
  /** Preenche só os domínios que a avaliação em leitura não registrou. */
  priorReport?: SeniorReport | null;
}

interface Source { answers: SeniorAnswers; exam: SeniorExam; grip: number | null; signals: ExamSignal[]; refs: SeniorReference[] }

function sourceOf(anamnesis: any, ctx: SeniorContext): Source {
  const refs = ctx.refs || SENIOR_REFERENCE_DEFAULTS;
  const exam = cleanExam(readSeniorExam(anamnesis));
  const answers = answersWithExam(seniorAnswersOf(anamnesis), exam);
  const grip = gripFromStrengthRows(anamnesis?.strengthTable);
  return { answers, exam, grip, refs, signals: examSignals(exam, { answers, refs, sex: ctx.sex, gripKgf: grip }) };
}

/** Soma dos segundos mantidos nas 4 posições (0 a 40). */
export function balanceTotal(balance: SeniorExam["balance"]): { total: number | null; stage?: BalanceStage } {
  let total: number | null = null;
  let stage: BalanceStage | undefined;
  for (const s of BALANCE_STAGES) {
    const held = balance?.[s];
    if (typeof held === "number" && Number.isFinite(held)) { total = (total ?? 0) + held; stage = s; }
  }
  return { total, stage };
}

/** As cinco medidas acompanhadas na reavaliação. Sem medida, `value` é nulo e nunca há sinal. */
export function seniorMeasures(anamnesis: any, ctx: SeniorContext = {}): SeniorMeasure[] {
  const { answers, exam, grip, signals, refs } = sourceOf(anamnesis, ctx);
  const has = (id: ExamSignal["id"]) => signals.some((s) => s.id === id);
  const sarcf = seniorScores(answers, refs).sarcf;
  const threshold = referenceValue(refs, "tandem_s");
  const balanceState = balanceReading(exam.balance, threshold);
  const positions = BALANCE_STAGES.filter((s) => typeof exam.balance?.[s] === "number").map((s) => ({ stage: s, seconds: exam.balance![s] as number }));
  const failing = positions.find((p) => p.stage !== "oneLeg" && p.seconds < threshold);
  const tandem = positions.find((p) => p.stage === "tandem");
  // Sem tandem e sem posição abaixo da referência, vale a posição mais avançada registrada: medida parcial, nunca "não medido".
  const key = failing || tandem || [...positions].reverse().find((p) => p.stage !== "oneLeg") || positions[0];
  const partial = !!key && !failing && !tandem;
  const gripRef = ctx.sex ? referenceValue(refs, ctx.sex === "male" ? "grip_male_kgf" : "grip_female_kgf") : null;
  return [
    { id: "tug", value: exam.tug?.seconds ?? null, notDone: exam.tug?.notDone, attention: has("tug"), reference: referenceValue(refs, "tug_s") },
    { id: "sts5", value: exam.sts5?.seconds ?? null, notDone: exam.sts5?.notDone, attention: has("sts5") || has("sts5_arms"), reference: referenceValue(refs, "sts5_s") },
    { id: "balance", value: key ? key.seconds : null, stage: key?.stage, positions, partial, notDone: exam.balance?.notDone, attention: balanceState === "attention", reference: key && key.stage !== "oneLeg" ? threshold : null },
    { id: "grip", value: grip, attention: has("grip"), reference: gripRef },
    { id: "sarcf", value: sarcf.total, attention: sarcf.attention, reference: referenceValue(refs, "sarcf_min") },
  ];
}

export const hasSeniorMeasure = (anamnesis: any): boolean =>
  hasSeniorModule(anamnesis) && seniorMeasures(anamnesis).some((m) => m.value != null);

/** "reported": nenhum achado nesta avaliação e as perguntas do link não foram refeitas; vale o último relato, sempre com a data dele. */
export type DomainStatus = "attention" | "clear" | "unassessed" | "reported";
export interface DomainRow {
  domain: SeniorDomain;
  status: DomainStatus;
  link: SeniorSignal[];
  exam: ExamSignal[];
  /** Sinais do último relato do link, quando esta avaliação não refez as perguntas do domínio. Nunca contam como achado de hoje. */
  reported: SeniorSignal[];
  /** Data do relato de onde `reported` veio; presente sempre que o relato anterior respondeu este domínio. */
  reportedAt?: string;
}

const answered = (...values: unknown[]): boolean => values.some((v) => (Array.isArray(v) ? v.length > 0 : v != null && v !== ""));

/** Domínios que o relato do link pergunta, e se foram respondidos. Fragilidade e humor só existem em consulta. */
const reportAnswered = (a: SeniorAnswers): Partial<Record<SeniorDomain, boolean>> => ({
  falls: answered(a.falls12m, a.unsteady, a.fearOfFalling, a.dizzyOnStanding),
  muscle: answered(a.sarcfStrength, a.sarcfAssist, a.sarcfRise, a.sarcfClimb),
  meds: answered(a.medCount, a.riskMeds),
  autonomy: answered(a.adlHelp),
  senses: answered(a.vision, a.hearing),
  nutrition: answered(a.weightLoss, a.appetite),
  environment: answered(a.livesAlone),
});

/**
 * Síntese pelos 9 domínios. Domínio com dado e sem achado sai "clear" (sem
 * sinais de atenção); domínio sem nenhum dado sai "unassessed", nunca "clear".
 * Humor e cognição só entra quando foi preenchido. Com `priorReport`, o domínio
 * cujas perguntas do link não foram refeitas nesta avaliação traz o último
 * relato com a data (um teste normal hoje não apaga uma queda relatada), nunca
 * como se tivesse sido perguntado hoje.
 */
export function domainSynthesis(anamnesis: any, ctx: SeniorContext = {}): DomainRow[] {
  const { answers: a, exam: e, grip, signals, refs } = sourceOf(anamnesis, ctx);
  const link = linkSignals(a, refs).filter((s) => !(s.id === "sarcf" && signals.some((x) => x.id === "sarcf")));
  const assessed: Record<SeniorDomain, boolean> = {
    falls: answered(a.falls12m, a.unsteady, a.fearOfFalling, a.dizzyOnStanding, e.tug?.seconds, balanceTotal(e.balance).total),
    muscle: answered(a.sarcfStrength, a.sarcfAssist, a.sarcfRise, a.sarcfClimb, e.sts5?.seconds, grip, e.calf?.cm) || !!e.sts5?.usedArms,
    meds: answered(a.medCount, a.riskMeds, e.lyingBp?.sys, e.lyingBp?.dia),
    autonomy: answered(a.adlHelp, instrumentScore(KATZ_DEF, e.katz).total, instrumentScore(LAWTON_DEF, e.lawton).total),
    senses: answered(a.vision, a.hearing),
    nutrition: answered(a.weightLoss, a.appetite),
    // Listas de marcar (barreiras, vulnerabilidades) só contam como vistas quando a consulta foi registrada.
    // A descrição livre por cômodo não é lida como achado nem como ausência dele: não torna o domínio "sem sinais".
    environment: answered(e.environment) || a.livesAlone === "yes",
    frailty: answered(e.vulnerabilities) || a.weightLoss === "yes",
    mood: answered(e.gds15, e.cognitive?.score),
  };
  const prior = ctx.priorReport;
  const askedNow = reportAnswered(a);
  return SENIOR_DOMAINS.filter((d) => d !== "mood" || assessed.mood).map((domain) => {
    const l = link.filter((s) => s.domain === domain);
    const x = signals.filter((s) => s.domain === domain);
    const carried = prior && !askedNow[domain] && reportAnswered(prior.answers)[domain]
      ? linkSignals(prior.answers, refs).filter((s) => s.domain === domain)
      : null;
    const base = { domain, link: l, exam: x, reported: carried || [], ...(carried ? { reportedAt: prior!.date } : {}) };
    if (l.length || x.length) return { ...base, status: "attention" as const };
    if (carried?.length) return { ...base, status: "reported" as const };
    if (assessed[domain]) return { ...base, status: "clear" as const };
    return { ...base, status: carried ? ("reported" as const) : ("unassessed" as const) };
  });
}

export type Trend = "better" | "worse" | "same";
export interface SeniorComparisonRow {
  id: SeniorMeasureId;
  before: number | null;
  after: number | null;
  delta: number | null;
  trend: Trend | null;
}

/** Antes e depois das cinco medidas; sem os dois valores, não há variação nem tendência. */
export function seniorComparison(before: any, after: any, ctx: SeniorContext = {}): SeniorComparisonRow[] {
  const b = seniorMeasures(before, ctx);
  const a = seniorMeasures(after, ctx);
  return SENIOR_MEASURES.map((id, i) => {
    const prev = b[i].value;
    const curr = a[i].value;
    if (prev == null || curr == null || id === "balance" && b[i].stage !== a[i].stage) return { id, before: prev, after: curr, delta: null, trend: null };
    const delta = Math.round((curr - prev) * 10) / 10;
    const trend: Trend = delta === 0 ? "same" : (delta < 0) === LOWER_IS_BETTER[id] ? "better" : "worse";
    return { id, before: prev, after: curr, delta, trend };
  });
}

type Dated = { id?: string; created_at?: string; anamnesis_data?: any; archived_at?: string | null };

/** Avaliação mais recente com dados do módulo (inclui a pré-avaliação pendente). `list` em ordem cronológica. */
export function latestSeniorAssessment<T extends Dated>(list: T[] | null | undefined): T | null {
  const all = (list || []).filter((a) => !a.archived_at && hasSeniorModule(a.anamnesis_data));
  return all.length ? all[all.length - 1] : null;
}

/** Avaliação anterior a `current` com pelo menos uma das cinco medidas. */
export function previousSeniorAssessment<T extends Dated>(list: T[] | null | undefined, current: Dated | null | undefined): T | null {
  if (!current?.created_at) return null;
  const earlier = (list || []).filter((a) => !a.archived_at && a.id !== current.id && String(a.created_at) < String(current.created_at) && hasSeniorMeasure(a.anamnesis_data));
  return earlier.length ? earlier[earlier.length - 1] : null;
}

/** Último relato do link respondido antes de `current` (o relato guardado numa continuação também vale). `list` cronológica. */
export function lastSeniorReport(list: Dated[] | null | undefined, current: Dated | null | undefined): SeniorReport | null {
  if (!current?.created_at) return null;
  const earlier = (list || []).filter((a) => !a.archived_at && a.id !== current.id && String(a.created_at) < String(current.created_at) && seniorAnswersOf(a.anamnesis_data));
  const last = earlier[earlier.length - 1];
  if (!last) return null;
  const an = last.anamnesis_data;
  return { answers: seniorAnswersOf(an)!, date: an?.senior?.completedAt || an?.patientSnapshot?.senior?.completedAt || String(last.created_at) };
}

/**
 * Último relato do mesmo paciente numa lista com vários (painel, exportação):
 * mesma chave do agrupamento da lista de pacientes (e-mail; sem e-mail, nome).
 */
export function priorSeniorReportAmong(all: Array<Dated & { patient_email?: string | null; patient_name?: string | null }> | null | undefined, current: (Dated & { patient_email?: string | null; patient_name?: string | null }) | null | undefined): SeniorReport | null {
  if (!current) return null;
  const key = (a: { patient_email?: string | null; patient_name?: string | null }) => a.patient_email || a.patient_name || null;
  const mine = key(current);
  if (!mine) return null;
  const same = (all || []).filter((a) => key(a) === mine).sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)));
  return lastSeniorReport(same, current);
}

/** Convite ao bloco 60+ no fim do link padrão: 60 anos ou mais, ou reavaliação de quem já tem o módulo. Nunca no próprio link 60+. */
export const offersSeniorAddOn = (input: { age: number | null; isSeniorLink: boolean; originalAnamnesis?: any }): boolean =>
  !input.isSeniorLink && ((input.age != null && input.age >= 60) || hasSeniorModule(input.originalAnamnesis));
