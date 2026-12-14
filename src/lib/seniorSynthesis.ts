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
  /** Equilíbrio: última posição registrada. */
  stage?: BalanceStage;
}

export interface SeniorContext {
  refs?: SeniorReference[];
  sex?: "female" | "male";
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
  const balance = balanceTotal(exam.balance);
  const gripRef = ctx.sex ? referenceValue(refs, ctx.sex === "male" ? "grip_male_kgf" : "grip_female_kgf") : null;
  return [
    { id: "tug", value: exam.tug?.seconds ?? null, notDone: exam.tug?.notDone, attention: has("tug"), reference: referenceValue(refs, "tug_s") },
    { id: "sts5", value: exam.sts5?.seconds ?? null, notDone: exam.sts5?.notDone, attention: has("sts5") || has("sts5_arms"), reference: referenceValue(refs, "sts5_s") },
    { id: "balance", value: balance.total, stage: balance.stage, notDone: exam.balance?.notDone, attention: has("balance"), reference: referenceValue(refs, "tandem_s") },
    { id: "grip", value: grip, attention: has("grip"), reference: gripRef },
    { id: "sarcf", value: sarcf.total, attention: sarcf.attention, reference: referenceValue(refs, "sarcf_min") },
  ];
}

export const hasSeniorMeasure = (anamnesis: any): boolean =>
  hasSeniorModule(anamnesis) && seniorMeasures(anamnesis).some((m) => m.value != null);

export type DomainStatus = "attention" | "clear" | "unassessed";
export interface DomainRow {
  domain: SeniorDomain;
  status: DomainStatus;
  link: SeniorSignal[];
  exam: ExamSignal[];
}

const answered = (...values: unknown[]): boolean => values.some((v) => (Array.isArray(v) ? v.length > 0 : v != null && v !== ""));

/**
 * Síntese pelos 9 domínios. Domínio com dado e sem achado sai "clear" (sem
 * sinais de atenção); domínio sem nenhum dado sai "unassessed", nunca "clear".
 * Humor e cognição só entra quando foi preenchido.
 */
export function domainSynthesis(anamnesis: any, ctx: SeniorContext = {}): DomainRow[] {
  const { answers: a, exam: e, grip, signals, refs } = sourceOf(anamnesis, ctx);
  const link = linkSignals(a, refs).filter((s) => !(s.id === "sarcf" && signals.some((x) => x.id === "sarcf")));
  const examDone = examHasContent(e);
  const assessed: Record<SeniorDomain, boolean> = {
    falls: answered(a.falls12m, a.unsteady, a.fearOfFalling, a.dizzyOnStanding, e.tug?.seconds, balanceTotal(e.balance).total),
    muscle: answered(a.sarcfStrength, a.sarcfAssist, a.sarcfRise, a.sarcfClimb, e.sts5?.seconds, grip, e.calf?.cm) || !!e.sts5?.usedArms,
    meds: answered(a.medCount, a.riskMeds, e.lyingBp?.sys, e.lyingBp?.dia),
    autonomy: answered(a.adlHelp),
    senses: answered(a.vision, a.hearing),
    nutrition: answered(a.weightLoss, a.appetite),
    // Listas de marcar (barreiras, vulnerabilidades) só contam como vistas quando a consulta foi registrada.
    environment: answered(a.livesAlone) || examDone,
    frailty: examDone || a.weightLoss === "yes",
    mood: answered(e.gds15, e.cognitive?.score),
  };
  return SENIOR_DOMAINS.filter((d) => d !== "mood" || assessed.mood).map((domain) => {
    const l = link.filter((s) => s.domain === domain);
    const x = signals.filter((s) => s.domain === domain);
    return { domain, link: l, exam: x, status: l.length || x.length ? "attention" : assessed[domain] ? "clear" : "unassessed" };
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
    if (prev == null || curr == null) return { id, before: prev, after: curr, delta: null, trend: null };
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

/** Convite ao bloco 60+ no fim do link padrão: 60 anos ou mais, ou reavaliação de quem já tem o módulo. Nunca no próprio link 60+. */
export const offersSeniorAddOn = (input: { age: number | null; isSeniorLink: boolean; originalAnamnesis?: any }): boolean =>
  !input.isSeniorLink && ((input.age != null && input.age >= 60) || hasSeniorModule(input.originalAnamnesis));
