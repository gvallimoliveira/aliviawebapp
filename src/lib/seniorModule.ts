/**
 * Módulo 60+ (mobilidade e prevenção de quedas) — regras puras.
 * Propriedade Aliv.iA: orquestra instrumentos de domínio público (CDC STEADI,
 * SARC-F, domínios do ICOPE/OMS). Quem responde nunca vê escore nem sinal de
 * atenção: estas funções alimentam só as telas do profissional.
 */

import { bestGrip } from "@/lib/assessmentFacts";
import {
  KATZ_DEF, LAWTON_DEF, MEEM_REFERENCE_ID, bpReading, cleanGeneralState, cleanInstrument, cleanMeemDomains, cleanRooms,
  instrumentScore, meemSchoolingBand, meemTotal,
  type GeneralState, type InstrumentAnswers, type MeemDomains, type RoomId,
} from "../../supabase/functions/_shared/seniorInstruments";
import { sarcfTotal } from "../../supabase/functions/_shared/seniorScores";

export type AssessmentLinkKind = "padrao" | "60mais" | "padrao+60mais";
export const LINK_KIND_PARAM = "tipo";
export const SENIOR_LINK_VALUE = "60mais";
export const SENIOR_MODULE_VERSION = 1;

/** Itens de segurança próprios do 60+: um "Sim" encerra o link com orientação de urgência. */
export const SENIOR_URGENT_KEYS = [
  "redflags.senior_head_injury",
  "redflags.senior_cannot_bear_weight",
  "redflags.senior_stroke_signs",
  "redflags.senior_faint_chest",
] as const;

export const hasSeniorUrgentFlag = (flags: Record<string, boolean> | null | undefined): boolean =>
  !!flags && SENIOR_URGENT_KEYS.some((k) => flags[k] === true);

export const linkKindFromParam = (value: string | null | undefined): AssessmentLinkKind =>
  value === SENIOR_LINK_VALUE ? "60mais" : "padrao";

/** Acrescenta `?tipo=60mais` preservando os demais parâmetros; o link padrão fica intacto. */
export function withLinkKind(url: string, kind: AssessmentLinkKind): string {
  if (kind !== "60mais") return url;
  const [base, hash = ""] = url.split("#");
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}${LINK_KIND_PARAM}=${SENIOR_LINK_VALUE}${hash ? `#${hash}` : ""}`;
}

export type Respondent = "self" | "family" | "caregiver" | "other";
export type Relation = "daughter" | "son" | "spouse" | "other_family" | "paid_caregiver" | "other";
export type YesNo = "yes" | "no";
export type YesSometimesNo = "yes" | "sometimes" | "no";
export type YesNoUnknown = "yes" | "no" | "unknown";
export type Falls = "none" | "1_3" | "4_plus";
export type GaitAid = "none" | "cane" | "walker" | "furniture" | "wheelchair";
export type SarcfLevel = "none" | "some" | "a_lot";
export type MedCount = "none" | "1_4" | "5_9" | "10_plus";
export type AdlItem = "bath" | "dress" | "toilet" | "meds" | "out";
export const ADL_ITEMS: AdlItem[] = ["bath", "dress", "toilet", "meds", "out"];
export const ADL_NONE = "none";

export interface SeniorAnswers {
  respondent?: Respondent;
  relation?: Relation;
  /** Momento em que o terceiro confirmou a autorização (LGPD). */
  thirdPartyConsentAt?: string;
  hasPain?: YesNo;
  falls12m?: Falls;
  fallInjury?: YesNo;
  unsteady?: YesSometimesNo;
  fearOfFalling?: YesNo;
  dizzyOnStanding?: YesSometimesNo;
  gaitAid?: GaitAid;
  sarcfStrength?: SarcfLevel;
  sarcfAssist?: SarcfLevel;
  sarcfRise?: SarcfLevel;
  sarcfClimb?: SarcfLevel;
  medCount?: MedCount;
  riskMeds?: YesNoUnknown;
  /** Itens de `ADL_ITEMS` ou só `ADL_NONE`. */
  adlHelp?: string[];
  livesAlone?: YesNo;
  vision?: YesNo;
  hearing?: YesNo;
  weightLoss?: YesNoUnknown;
  appetite?: YesNo;
}

export const isThirdParty = (a: Pick<SeniorAnswers, "respondent">): boolean =>
  !!a.respondent && a.respondent !== "self";

/** Primeiro nome para o pronome dinâmico; vazio quando a própria pessoa responde. */
export function subjectName(fullName: string | null | undefined, a: Pick<SeniorAnswers, "respondent">): string {
  if (!isThirdParty(a)) return "";
  return (fullName || "").trim().split(/\s+/)[0] || "";
}

/** "Não preciso de ajuda" é exclusivo: marcar um item o desmarca e vice-versa. */
export function toggleAdl(current: string[] | undefined, item: string): string[] {
  const list = current || [];
  if (item === ADL_NONE) return list.includes(ADL_NONE) ? [] : [ADL_NONE];
  const base = list.filter((i) => i !== ADL_NONE);
  return base.includes(item) ? base.filter((i) => i !== item) : [...base, item];
}

export const adlCount = (a: SeniorAnswers): number =>
  (a.adlHelp || []).filter((i) => (ADL_ITEMS as string[]).includes(i)).length;

// ── Tabela de referência (valor padrão + fonte); editável por profissional/clínica ──
export { SENIOR_REFERENCE_DEFAULTS, resolveReferences, referenceValue, diffFromDefaults } from "../../supabase/functions/_shared/seniorReferences";
export type { SeniorReferenceId, SeniorReference, SeniorReferenceOverrides } from "../../supabase/functions/_shared/seniorReferences";
import { SENIOR_REFERENCE_DEFAULTS, resolveReferences, referenceValue, diffFromDefaults, type SeniorReference, type SeniorReferenceId, type SeniorReferenceOverrides } from "../../supabase/functions/_shared/seniorReferences";

// ── Pontuação ──
const SARCF_POINTS: Record<SarcfLevel, number> = { none: 0, some: 1, a_lot: 2 };
const FALLS_POINTS: Record<Falls, number> = { none: 0, "1_3": 1, "4_plus": 2 };
/** Menor quantidade de cada faixa de medicamentos. */
const MED_FLOOR: Record<MedCount, number> = { none: 0, "1_4": 1, "5_9": 5, "10_plus": 10 };

export interface SeniorScores {
  steadi: { q1: boolean; q2: boolean; q3: boolean; count: number; positive: boolean };
  /** total só existe com os 5 itens respondidos; o item de quedas vem de `falls12m`. */
  sarcf: { total: number | null; attention: boolean };
  polypharmacy: boolean;
  adlCount: number;
}

export function seniorScores(a: SeniorAnswers, refs: SeniorReference[] = SENIOR_REFERENCE_DEFAULTS): SeniorScores {
  const q1 = !!a.falls12m && a.falls12m !== "none";
  const q2 = a.unsteady === "yes" || a.unsteady === "sometimes";
  const q3 = a.fearOfFalling === "yes";
  const count = [q1, q2, q3].filter(Boolean).length;
  const total = sarcfTotal(a as Record<string, unknown>);
  return {
    steadi: { q1, q2, q3, count, positive: count >= referenceValue(refs, "steadi_min_positive") },
    sarcf: { total, attention: total != null && total >= referenceValue(refs, "sarcf_min") },
    polypharmacy: !!a.medCount && MED_FLOOR[a.medCount] >= referenceValue(refs, "polypharmacy_min"),
    adlCount: adlCount(a),
  };
}

export type SeniorDomain =
  | "falls" | "muscle" | "meds" | "autonomy" | "senses" | "nutrition" | "environment" | "frailty" | "mood";

export type SeniorSignalId =
  | "falls" | "fall_injury" | "unsteady" | "fear_of_falling" | "dizzy_on_standing" | "steadi_positive"
  | "sarcf" | "polypharmacy" | "risk_meds" | "adl_help" | "lives_alone" | "vision" | "hearing"
  | "weight_loss" | "appetite";

export interface SeniorSignal { id: SeniorSignalId; domain: SeniorDomain }

/** Sinais de atenção do relato (Parte A), na ordem do card do prontuário. Só para o profissional. */
export function linkSignals(a: SeniorAnswers, refs: SeniorReference[] = SENIOR_REFERENCE_DEFAULTS): SeniorSignal[] {
  const s = seniorScores(a, refs);
  const out: SeniorSignal[] = [];
  const add = (cond: boolean, id: SeniorSignalId, domain: SeniorDomain) => { if (cond) out.push({ id, domain }); };
  add(s.steadi.q1, "falls", "falls");
  add(a.fallInjury === "yes" && s.steadi.q1, "fall_injury", "falls");
  add(s.steadi.q2, "unsteady", "falls");
  add(s.steadi.q3, "fear_of_falling", "falls");
  add(a.dizzyOnStanding === "yes" || a.dizzyOnStanding === "sometimes", "dizzy_on_standing", "falls");
  add(s.steadi.positive, "steadi_positive", "falls");
  add(s.sarcf.attention, "sarcf", "muscle");
  add(s.polypharmacy, "polypharmacy", "meds");
  add(a.riskMeds === "yes", "risk_meds", "meds");
  add(s.adlCount > 0, "adl_help", "autonomy");
  add(a.livesAlone === "yes", "lives_alone", "environment");
  add(a.vision === "yes", "vision", "senses");
  add(a.hearing === "yes", "hearing", "senses");
  add(a.weightLoss === "yes", "weight_loss", "nutrition");
  add(a.appetite === "yes", "appetite", "nutrition");
  return out;
}

/** PA deitado e em pé passa a ser sugerida (nunca exigida) com tontura ao levantar ou queda no ano. */
export const suggestsOrthostaticBp = (a: SeniorAnswers): boolean =>
  a.dizzyOnStanding === "yes" || a.dizzyOnStanding === "sometimes" || (!!a.falls12m && a.falls12m !== "none");

// ── Etapas do link e validação ──
export type SeniorSection = "pain" | "falls" | "strength" | "autonomy" | "senses" | "summary";
export const SENIOR_SECTIONS: SeniorSection[] = ["pain", "falls", "strength", "autonomy", "senses", "summary"];

export function respondentComplete(a: SeniorAnswers): boolean {
  if (!a.respondent) return false;
  if (!isThirdParty(a)) return true;
  return !!a.relation && !!a.thirdPartyConsentAt;
}

export function sectionComplete(
  section: SeniorSection,
  a: SeniorAnswers,
  pain: { regions: string[]; score: number | null },
): boolean {
  switch (section) {
    case "pain":
      if (a.hasPain === "no") return true;
      return a.hasPain === "yes" && pain.regions.length > 0 && pain.score != null;
    case "falls":
      return !!a.falls12m && (a.falls12m === "none" || !!a.fallInjury) && !!a.unsteady && !!a.fearOfFalling && !!a.dizzyOnStanding;
    case "strength":
      return !!a.gaitAid && !!a.sarcfStrength && !!a.sarcfAssist && !!a.sarcfRise && !!a.sarcfClimb;
    case "autonomy":
      return !!a.medCount && !!a.riskMeds && (a.adlHelp || []).length > 0 && !!a.livesAlone;
    case "senses":
      return !!a.vision && !!a.hearing && !!a.weightLoss && !!a.appetite;
    case "summary":
      return true;
  }
}

/** Respostas que deixaram de se aplicar não ficam gravadas (ex.: lesão sem queda). */
export function cleanAnswers(a: SeniorAnswers): SeniorAnswers {
  const out: SeniorAnswers = { ...a };
  if (out.falls12m === "none") delete out.fallInjury;
  if (!isThirdParty(out)) { delete out.relation; delete out.thirdPartyConsentAt; }
  return out;
}

export function ageOnDate(birthDate: string | null | undefined, on: Date = new Date()): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = on.getFullYear() - y;
  if (on.getMonth() + 1 < m || (on.getMonth() + 1 === m && on.getDate() < d)) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

export interface SeniorRecord {
  version: number;
  answers: SeniorAnswers;
  completedAt: string;
  /** Parte B, preenchida em consulta; as respostas do link ficam intactas ao lado. */
  exam?: Record<string, any>;
  examAt?: string;
  /** Diferenças das referências em vigor quando a Parte B foi salva: o laudo lê os mesmos cortes da consulta. */
  refOverrides?: SeniorReferenceOverrides | null;
  /** Sexo conhecido quando a Parte B foi salva, para as referências por sexo do laudo. */
  sex?: "female" | "male";
}

/** Bloco 60+ gravado dentro do relato da avaliação (`anamnesis_data`). */
export const readSeniorRecord = (anamnesis: any): SeniorRecord | null =>
  anamnesis && typeof anamnesis === "object" && anamnesis.senior && typeof anamnesis.senior.answers === "object"
    ? (anamnesis.senior as SeniorRecord)
    : null;

export const assessmentLinkKind = (anamnesis: any): AssessmentLinkKind =>
  anamnesis?.linkKind === "60mais" || anamnesis?.linkKind === "padrao+60mais" ? anamnesis.linkKind : "padrao";

// ── Pré-avaliação recebida, pendente de complementação ──
/**
 * A resposta do link 60+ é só o relato: fica pendente até ser complementada em
 * consulta (ou até existir uma avaliação manual própria). Nunca conta como a
 * avaliação "Atual" do prontuário.
 */
export const isPendingSeniorPreAssessment = (a: { anamnesis_data?: any } | null | undefined): boolean => {
  const an = a?.anamnesis_data;
  return !!an && an.linkKind === "60mais" && !an.completedInPerson && !an.manualEntry;
};

/** Avaliação em foco no prontuário: a mais recente que não é pré-avaliação 60+ pendente. `list` em ordem cronológica. */
export function currentAssessment<T extends { anamnesis_data?: any }>(list: T[] | null | undefined): T | null {
  const all = list || [];
  for (let i = all.length - 1; i >= 0; i -= 1) if (!isPendingSeniorPreAssessment(all[i])) return all[i];
  return all.length ? all[all.length - 1] : null;
}

// ── Card-resumo do link (topo da avaliação manual) ──
/** Perguntas de segurança respondidas "Sim" no link: formato do link (chave → boolean) ou a cópia guardada na continuação. */
export function linkSafetyYes(redFlags: unknown, anamnesis?: any): string[] {
  const out = new Set<string>();
  if (redFlags && typeof redFlags === "object" && !Array.isArray(redFlags)) {
    for (const [key, value] of Object.entries(redFlags as Record<string, unknown>)) {
      if (value === true && key !== "detected") out.add(key);
    }
  }
  if (Array.isArray(anamnesis?.linkRedFlags)) anamnesis.linkRedFlags.forEach((k: unknown) => { if (typeof k === "string") out.add(k); });
  return [...out];
}

export type SeniorCardItem =
  | { kind: "respondent" }
  | { kind: "safety"; key: string }
  | { kind: "signal"; id: SeniorSignalId };

export const SENIOR_CARD_MAX = 8;

/** Só itens positivos, na ordem: quem respondeu, segurança, quedas, STEADI, SARC-F, remédios, autonomia, sentidos e peso. */
export function seniorCardItems(
  a: SeniorAnswers,
  safetyYes: string[] = [],
  refs: SeniorReference[] = SENIOR_REFERENCE_DEFAULTS,
  max: number = SENIOR_CARD_MAX,
): { items: SeniorCardItem[]; hidden: number } {
  const all: SeniorCardItem[] = [
    ...(a.respondent ? [{ kind: "respondent" } as SeniorCardItem] : []),
    ...safetyYes.map((key) => ({ kind: "safety", key } as SeniorCardItem)),
    ...linkSignals(a, refs).map((s) => ({ kind: "signal", id: s.id } as SeniorCardItem)),
  ];
  return { items: all.slice(0, max), hidden: Math.max(0, all.length - max) };
}

// ── Parte B: avaliação presencial ──
export type NotDoneReason = "refusal" | "pain" | "unsafe" | "no_space" | "wheelchair" | "other";
export const NOT_DONE_REASONS: NotDoneReason[] = ["refusal", "pain", "unsafe", "no_space", "wheelchair", "other"];
export type TugNote = "short_steps" | "loses_balance" | "holds_furniture" | "hesitates_turning";
export const TUG_NOTES: TugNote[] = ["short_steps", "loses_balance", "holds_furniture", "hesitates_turning"];
export type EnvBarrier = "rugs" | "night_light" | "no_grab_bars" | "no_handrail" | "clutter" | "slippery" | "low_seat" | "pet";
export const ENV_BARRIERS: EnvBarrier[] = ["rugs", "night_light", "no_grab_bars", "no_handrail", "clutter", "slippery", "low_seat", "pet"];
export type Vulnerability = "choking" | "skin" | "incontinence" | "low_fluids" | "weight_loss";
export const VULNERABILITIES: Vulnerability[] = ["choking", "skin", "incontinence", "low_fluids", "weight_loss"];
export type BalanceStage = "feetTogether" | "semiTandem" | "tandem" | "oneLeg";
export const BALANCE_STAGES: BalanceStage[] = ["feetTogether", "semiTandem", "tandem", "oneLeg"];
export const BALANCE_HOLD_S = 10;
export type CognitiveInstrument = "meem" | "moca" | "other";

export interface Bp { sys?: number | null; dia?: number | null }
export interface SeniorExam {
  restBp?: Bp;
  hr?: number | null;
  spo2?: number | null;
  /** Frequência respiratória em repouso (irpm). */
  rr?: number | null;
  /** Estado geral marcado por cards; só o que foi marcado vira frase no relatório. */
  general?: GeneralState;
  auscultation?: string;
  lyingBp?: Bp;
  standing1Bp?: Bp;
  standing3Bp?: Bp;
  orthoSymptoms?: boolean;
  tug?: { seconds?: number | null; aid?: GaitAid; notes?: TugNote[]; notDone?: NotDoneReason };
  sts5?: { seconds?: number | null; usedArms?: boolean; notDone?: NotDoneReason };
  balance?: Partial<Record<BalanceStage, number | null>> & { notDone?: NotDoneReason };
  calf?: { cm?: number | null; side?: "right" | "left" };
  environment?: EnvBarrier[];
  /** Descrição livre do ambiente por cômodo, ao lado do checklist de barreiras. */
  rooms?: Partial<Record<RoomId, string>>;
  vulnerabilities?: Vulnerability[];
  gds15?: number | null;
  /** MEEM: `domains` guarda só as pontuações por domínio (nunca as perguntas); completo, a soma vira o escore. */
  cognitive?: { instrument?: CognitiveInstrument; score?: number | null; schoolingYears?: number | null; domains?: MeemDomains };
  katz?: InstrumentAnswers;
  lawton?: InstrumentAnswers;
  /** SARC-F perguntado em consulta (reavaliação ou paciente sem link 60+); quedas perguntadas uma vez também aqui. */
  sarcf?: SarcfExam;
  /** Autonomia, sentidos e alimentação perguntados em consulta, quando o link 60+ não foi respondido. */
  consult?: ConsultReport;
}

export type ConsultReport = Pick<SeniorAnswers, "adlHelp" | "vision" | "hearing" | "weightLoss" | "appetite">;
export const CONSULT_KEYS = ["adlHelp", "vision", "hearing", "weightLoss", "appetite"] as const;

export interface SarcfExam { strength?: SarcfLevel; assist?: SarcfLevel; rise?: SarcfLevel; climb?: SarcfLevel; falls?: Falls }

/** Respostas usadas nos escores: o que foi perguntado em consulta prevalece sobre o relato do link. */
export function answersWithExam(a: SeniorAnswers | null | undefined, exam: SeniorExam | null | undefined): SeniorAnswers {
  const out: SeniorAnswers = { ...(a || {}) };
  const s = exam?.sarcf;
  if (s?.strength) out.sarcfStrength = s.strength;
  if (s?.assist) out.sarcfAssist = s.assist;
  if (s?.rise) out.sarcfRise = s.rise;
  if (s?.climb) out.sarcfClimb = s.climb;
  if (s?.falls) out.falls12m = s.falls;
  const c = exam?.consult;
  if (c?.adlHelp?.length) out.adlHelp = c.adlHelp;
  if (c?.vision) out.vision = c.vision;
  if (c?.hearing) out.hearing = c.hearing;
  if (c?.weightLoss) out.weightLoss = c.weightLoss;
  if (c?.appetite) out.appetite = c.appetite;
  return out;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const bpFilled = (bp?: Bp): boolean => num(bp?.sys) != null || num(bp?.dia) != null;

/**
 * A PA deitado e em pé, no início da avaliação, já vem aberta quando o relato
 * do link a sugere (tontura ao levantar ou queda) ou quando já há medida;
 * nos demais casos fica recolhida para não pesar o primeiro contato.
 */
export function orthoStartsOpen(answers: SeniorAnswers | null | undefined, exam: SeniorExam | null | undefined): boolean {
  const e = exam || {};
  return suggestsOrthostaticBp(answers || {}) || bpFilled(e.lyingBp) || bpFilled(e.standing1Bp) || bpFilled(e.standing3Bp) || !!e.orthoSymptoms;
}

/** Sinais vitais de repouso já anotados (PA, FC ou SpO2). */
export function restVitalsFilled(exam: SeniorExam | null | undefined): boolean {
  const e = exam || {};
  return bpFilled(e.restBp) || num(e.hr) != null || num(e.spo2) != null || num(e.rr) != null;
}

export interface OrthostaticResult {
  measured: boolean;
  /** Maior queda (deitado − em pé) em 1 ou 3 min; negativo quando a pressão subiu. */
  systolicDrop: number | null;
  diastolicDrop: number | null;
  positive: boolean;
}

export function orthostaticResult(exam: SeniorExam, refs: SeniorReference[] = SENIOR_REFERENCE_DEFAULTS): OrthostaticResult {
  const drop = (key: "sys" | "dia"): number | null => {
    const lying = num(exam.lyingBp?.[key]);
    if (lying == null) return null;
    const drops = [exam.standing1Bp, exam.standing3Bp]
      .map((bp) => num(bp?.[key]))
      .filter((v): v is number => v != null)
      .map((standing) => lying - standing);
    return drops.length ? Math.max(...drops) : null;
  };
  const systolicDrop = drop("sys");
  const diastolicDrop = drop("dia");
  const positive =
    (systolicDrop != null && systolicDrop >= referenceValue(refs, "ortho_systolic_drop")) ||
    (diastolicDrop != null && diastolicDrop >= referenceValue(refs, "ortho_diastolic_drop"));
  return { measured: systolicDrop != null || diastolicDrop != null, systolicDrop, diastolicDrop, positive };
}

/** Bloco de vulnerabilidades abre sozinho com 2+ ajudas no dia a dia, andador/cadeira de rodas ou 80 anos ou mais. */
export const vulnerabilitiesAutoOpen = (a: SeniorAnswers, age: number | null): boolean =>
  adlCount(a) >= 2 || a.gaitAid === "walker" || a.gaitAid === "wheelchair" || (age != null && age >= 80);

/** Ambiente em destaque: mora só e rastreio de quedas positivo. */
export const environmentHighlighted = (a: SeniorAnswers, refs: SeniorReference[] = SENIOR_REFERENCE_DEFAULTS): boolean =>
  a.livesAlone === "yes" && seniorScores(a, refs).steadi.positive;

/** Perda de peso relatada no link já vem marcada nas vulnerabilidades. */
export function effectiveVulnerabilities(exam: SeniorExam, a: SeniorAnswers): Vulnerability[] {
  const set = new Set<Vulnerability>(exam.vulnerabilities || []);
  if (a.weightLoss === "yes") set.add("weight_loss");
  return VULNERABILITIES.filter((v) => set.has(v));
}

/** Remove o que ficou vazio e as medidas de um teste marcado como não realizado. */
export function cleanExam(exam: SeniorExam | null | undefined): SeniorExam {
  const e = exam || {};
  const out: SeniorExam = {};
  const bp = (key: "restBp" | "lyingBp" | "standing1Bp" | "standing3Bp") => {
    if (bpFilled(e[key])) out[key] = { sys: num(e[key]?.sys), dia: num(e[key]?.dia) };
  };
  bp("restBp"); bp("lyingBp"); bp("standing1Bp"); bp("standing3Bp");
  if (num(e.hr) != null) out.hr = e.hr;
  if (num(e.spo2) != null) out.spo2 = e.spo2;
  if (num(e.rr) != null) out.rr = e.rr;
  const general = cleanGeneralState(e.general);
  if (Object.keys(general).length) out.general = general;
  if (typeof e.auscultation === "string" && e.auscultation.trim()) out.auscultation = e.auscultation.trim().slice(0, 600);
  const rooms = cleanRooms(e.rooms);
  if (Object.keys(rooms).length) out.rooms = rooms;
  const katz = cleanInstrument(KATZ_DEF, e.katz);
  if (Object.keys(katz).length) out.katz = katz;
  const lawton = cleanInstrument(LAWTON_DEF, e.lawton);
  if (Object.keys(lawton).length) out.lawton = lawton;
  if (e.orthoSymptoms) out.orthoSymptoms = true;
  if (e.tug?.notDone) out.tug = { notDone: e.tug.notDone };
  else if (num(e.tug?.seconds) != null || (e.tug?.notes || []).length) {
    out.tug = { seconds: num(e.tug?.seconds), ...(e.tug?.aid ? { aid: e.tug.aid } : {}), ...((e.tug?.notes || []).length ? { notes: e.tug!.notes } : {}) };
  }
  if (e.sts5?.notDone) out.sts5 = { notDone: e.sts5.notDone };
  else if (num(e.sts5?.seconds) != null || e.sts5?.usedArms) {
    out.sts5 = { seconds: num(e.sts5?.seconds), ...(e.sts5?.usedArms ? { usedArms: true } : {}) };
  }
  if (e.balance?.notDone) out.balance = { notDone: e.balance.notDone };
  else {
    const stages: Partial<Record<BalanceStage, number>> = {};
    for (const stage of BALANCE_STAGES) {
      const held = num(e.balance?.[stage]);
      // Cada posição vale por si: quem não sustenta os pés juntos pode sustentar o semi-tandem.
      if (held != null) stages[stage] = Math.min(BALANCE_HOLD_S, Math.max(0, held));
    }
    if (Object.keys(stages).length) out.balance = stages;
  }
  if (num(e.calf?.cm) != null) out.calf = { cm: e.calf!.cm, ...(e.calf?.side ? { side: e.calf.side } : {}) };
  if ((e.environment || []).length) out.environment = ENV_BARRIERS.filter((b) => e.environment!.includes(b));
  if ((e.vulnerabilities || []).length) out.vulnerabilities = VULNERABILITIES.filter((v) => e.vulnerabilities!.includes(v));
  if (num(e.gds15) != null) out.gds15 = e.gds15;
  const meemDomains = cleanMeemDomains(e.cognitive?.domains);
  const hasDomains = Object.keys(meemDomains).length > 0;
  if (e.cognitive && (num(e.cognitive.score) != null || num(e.cognitive.schoolingYears) != null || hasDomains)) {
    // Com os sete domínios preenchidos, o escore é a soma deles; parcial, o escore digitado (se houver) fica como está.
    const sum = meemTotal(meemDomains).total;
    out.cognitive = {
      ...(hasDomains ? { instrument: "meem" as CognitiveInstrument } : e.cognitive.instrument ? { instrument: e.cognitive.instrument } : {}),
      score: sum ?? num(e.cognitive.score),
      schoolingYears: num(e.cognitive.schoolingYears),
      ...(hasDomains ? { domains: meemDomains } : {}),
    };
  }
  if (e.sarcf) {
    const sarcf: SarcfExam = {};
    for (const key of ["strength", "assist", "rise", "climb", "falls"] as const) if (e.sarcf[key]) (sarcf as any)[key] = e.sarcf[key];
    if (Object.keys(sarcf).length) out.sarcf = sarcf;
  }
  if (e.consult) {
    const consult: ConsultReport = {};
    if ((e.consult.adlHelp || []).length) consult.adlHelp = e.consult.adlHelp;
    for (const key of ["vision", "hearing", "weightLoss", "appetite"] as const) if (e.consult[key]) (consult as any)[key] = e.consult[key];
    if (Object.keys(consult).length) out.consult = consult;
  }
  return out;
}

export const examHasContent = (exam: SeniorExam | null | undefined): boolean => Object.keys(cleanExam(exam)).length > 0;

/**
 * Bloco `senior` com a Parte B gravada ao lado das respostas do link, que nunca são reescritas.
 * `correction`: ajuste feito depois, pelo prontuário; a data da medida, os cortes e o sexo
 * já guardados naquela consulta ficam como estavam.
 */
export function seniorWithExam(
  previous: any,
  exam: SeniorExam | null | undefined,
  opts: { refs?: SeniorReference[] | null; refsFailed?: boolean; sex?: "female" | "male" | null; now?: string; correction?: boolean } = {},
): Record<string, any> {
  const prev = previous && typeof previous === "object" ? previous : {};
  const has = examHasContent(exam);
  const keep = !!opts.correction;
  const out: Record<string, any> = {
    version: SENIOR_MODULE_VERSION, answers: {}, completedAt: null,
    ...prev,
    exam: cleanExam(exam),
    examAt: has ? (keep && prev.examAt ? prev.examAt : opts.now || new Date().toISOString()) : null,
  };
  if (has && !opts.refsFailed && opts.refs && !(keep && prev.refOverrides)) out.refOverrides = diffFromDefaults(opts.refs);
  if (has && opts.sex && !(keep && prev.sex)) out.sex = opts.sex;
  return out;
}

export type ExamSignalId =
  | "ortho" | "tug" | "sts5" | "sts5_arms" | "balance" | "grip" | "grip_sarcf" | "sarcf" | "calf" | "environment"
  | "vuln_choking" | "vuln_skin" | "vuln_incontinence" | "vuln_low_fluids" | "vuln_weight_loss" | "gds15"
  | "katz" | "lawton" | "meem";

export interface ExamSignal {
  id: ExamSignalId;
  domain: SeniorDomain;
  /** Valor medido e referência usada, quando o sinal é numérico. */
  value?: number;
  reference?: number;
  stage?: BalanceStage;
}

export interface ExamContext {
  answers?: SeniorAnswers;
  refs?: SeniorReference[];
  sex?: "female" | "male";
  /** Melhor valor de preensão manual da dinamometria (kgf). */
  gripKgf?: number | null;
}

/** Sinais de atenção da Parte B. Teste não realizado ou sem medida nunca gera sinal. */
export function examSignals(exam: SeniorExam | null | undefined, ctx: ExamContext = {}): ExamSignal[] {
  const e = cleanExam(exam);
  const refs = ctx.refs || SENIOR_REFERENCE_DEFAULTS;
  const answers = answersWithExam(ctx.answers, e);
  const out: ExamSignal[] = [];

  const ortho = orthostaticResult(e, refs);
  if (ortho.positive) {
    const systolicHit = ortho.systolicDrop != null && ortho.systolicDrop >= referenceValue(refs, "ortho_systolic_drop");
    out.push({
      id: "ortho", domain: "meds",
      value: systolicHit ? ortho.systolicDrop! : ortho.diastolicDrop!,
      reference: referenceValue(refs, systolicHit ? "ortho_systolic_drop" : "ortho_diastolic_drop"),
    });
  }
  const tug = num(e.tug?.seconds);
  if (tug != null && tug >= referenceValue(refs, "tug_s")) out.push({ id: "tug", domain: "falls", value: tug, reference: referenceValue(refs, "tug_s") });
  for (const stage of ["feetTogether", "semiTandem", "tandem"] as BalanceStage[]) {
    const held = num(e.balance?.[stage]);
    if (held != null && held < referenceValue(refs, "tandem_s")) {
      out.push({ id: "balance", domain: "falls", value: held, reference: referenceValue(refs, "tandem_s"), stage });
      break;
    }
  }
  const sts = num(e.sts5?.seconds);
  if (sts != null && sts > referenceValue(refs, "sts5_s")) out.push({ id: "sts5", domain: "muscle", value: sts, reference: referenceValue(refs, "sts5_s") });
  if (e.sts5?.usedArms) out.push({ id: "sts5_arms", domain: "muscle" });
  if (e.sarcf) {
    const sarcf = seniorScores(answers, refs).sarcf;
    if (sarcf.attention) out.push({ id: "sarcf", domain: "muscle", value: sarcf.total!, reference: referenceValue(refs, "sarcf_min") });
  }
  const grip = num(ctx.gripKgf);
  if (grip != null && ctx.sex) {
    const reference = referenceValue(refs, ctx.sex === "male" ? "grip_male_kgf" : "grip_female_kgf");
    if (grip < reference) {
      out.push({ id: "grip", domain: "muscle", value: grip, reference });
      if (seniorScores(answers, refs).sarcf.attention) out.push({ id: "grip_sarcf", domain: "muscle" });
    }
  }
  const calf = num(e.calf?.cm);
  if (calf != null) {
    const male = referenceValue(refs, "calf_male_cm");
    const female = referenceValue(refs, "calf_female_cm");
    // Sem sexo conhecido, só há sinal quando as duas referências coincidem.
    const reference = ctx.sex === "male" ? male : ctx.sex === "female" ? female : male === female ? male : null;
    if (reference != null && calf < reference) out.push({ id: "calf", domain: "muscle", value: calf, reference });
  }
  if ((e.environment || []).length) out.push({ id: "environment", domain: "environment", value: e.environment!.length });
  for (const v of effectiveVulnerabilities(e, answers)) out.push({ id: `vuln_${v}` as ExamSignalId, domain: "frailty" });
  const gds = num(e.gds15);
  if (gds != null && gds >= referenceValue(refs, "gds15_min")) out.push({ id: "gds15", domain: "mood", value: gds, reference: referenceValue(refs, "gds15_min") });
  const katz = instrumentScore(KATZ_DEF, e.katz);
  if (katz.total != null && katz.band !== "independent") out.push({ id: "katz", domain: "autonomy", value: katz.total, reference: katz.max });
  const lawton = instrumentScore(LAWTON_DEF, e.lawton);
  if (lawton.total != null && lawton.band !== "independent") out.push({ id: "lawton", domain: "autonomy", value: lawton.total, reference: lawton.max });
  const meem = meemReading(e, refs);
  if (meem?.attention) out.push({ id: "meem", domain: "mood", value: meem.score, reference: meem.cut! });
  return out;
}

/** MEEM: escore, corte pela escolaridade (quando conhecida) e leitura. Sem escolaridade não há corte nem sinal. */
export function meemReading(exam: SeniorExam | null | undefined, refs: SeniorReference[] = SENIOR_REFERENCE_DEFAULTS): { score: number; cut: number | null; attention: boolean } | null {
  const c = exam?.cognitive;
  if (!c || (c.instrument && c.instrument !== "meem")) return null;
  const score = num(c.score) ?? meemTotal(c.domains).total;
  if (score == null || (!c.instrument && !c.domains)) return null;
  const band = meemSchoolingBand(c.schoolingYears);
  const cut = band ? referenceValue(refs, MEEM_REFERENCE_ID[band]) : null;
  return { score, cut, attention: cut != null && score < cut };
}

/** PA de repouso frente à faixa configurada: descreve só aquele momento, nunca um diagnóstico. */
export const restBpReading = (exam: SeniorExam | null | undefined, refs: SeniorReference[] = SENIOR_REFERENCE_DEFAULTS) =>
  bpReading(exam?.restBp, { sysMin: referenceValue(refs, "bp_sys_min"), sysMax: referenceValue(refs, "bp_sys_max"), diaMax: referenceValue(refs, "bp_dia_max") });

/** Preensão manual lida da tabela de dinamometria: melhor lado da linha de preensão. */
export function gripFromStrengthRows(rows: Array<{ movement?: string; leftValue?: string; rightValue?: string }> | null | undefined): number | null {
  return bestGrip(rows);
}

/** Parte B aparece para quem respondeu o módulo ou tem 60 anos ou mais; nunca é exigida. */
export const offersSeniorExam = (anamnesis: any, age: number | null): boolean =>
  !!readSeniorRecord(anamnesis) || assessmentLinkKind(anamnesis) !== "padrao" || (age != null && age >= 60);

export const readSeniorExam = (anamnesis: any): SeniorExam =>
  anamnesis?.senior && typeof anamnesis.senior.exam === "object" && anamnesis.senior.exam ? (anamnesis.senior.exam as SeniorExam) : {};
