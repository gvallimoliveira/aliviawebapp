/**
 * Módulo 60+ (mobilidade e prevenção de quedas) — regras puras.
 * Propriedade Aliv.iA: orquestra instrumentos de domínio público (CDC STEADI,
 * SARC-F, domínios do ICOPE/OMS). Quem responde nunca vê escore nem sinal de
 * atenção: estas funções alimentam só as telas do profissional.
 */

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
export type SeniorReferenceId =
  | "tug_s" | "tandem_s" | "steadi_min_positive" | "sarcf_min" | "sts5_s"
  | "grip_male_kgf" | "grip_female_kgf" | "calf_male_cm" | "calf_female_cm"
  | "ortho_systolic_drop" | "ortho_diastolic_drop" | "polypharmacy_min" | "gds15_min";

export interface SeniorReference {
  id: SeniorReferenceId;
  value: number;
  /** Como o valor medido vira sinal de atenção. */
  rule: "gte" | "gt" | "lt";
  unit: string;
  min: number;
  max: number;
  step: number;
  source: string;
}

export const SENIOR_REFERENCE_DEFAULTS: SeniorReference[] = [
  { id: "tug_s", value: 12, rule: "gte", unit: "s", min: 5, max: 40, step: 0.5, source: "CDC STEADI" },
  { id: "tandem_s", value: 10, rule: "lt", unit: "s", min: 3, max: 30, step: 1, source: "CDC STEADI (4-Stage Balance Test)" },
  { id: "steadi_min_positive", value: 1, rule: "gte", unit: "/3", min: 1, max: 3, step: 1, source: "CDC STEADI" },
  { id: "sarcf_min", value: 4, rule: "gte", unit: "/10", min: 1, max: 10, step: 1, source: "Malmstrom et al., 2016 · Barbosa-Silva et al., 2016" },
  { id: "sts5_s", value: 15, rule: "gt", unit: "s", min: 5, max: 60, step: 0.5, source: "EWGSOP2 (Cruz-Jentoft et al., 2019)" },
  { id: "grip_male_kgf", value: 27, rule: "lt", unit: "kgf", min: 5, max: 60, step: 0.5, source: "EWGSOP2" },
  { id: "grip_female_kgf", value: 16, rule: "lt", unit: "kgf", min: 5, max: 60, step: 0.5, source: "EWGSOP2" },
  { id: "calf_male_cm", value: 31, rule: "lt", unit: "cm", min: 20, max: 45, step: 0.5, source: "MNA (alternativa AWGS 2019: 34 cm)" },
  { id: "calf_female_cm", value: 31, rule: "lt", unit: "cm", min: 20, max: 45, step: 0.5, source: "MNA (alternativa AWGS 2019: 33 cm)" },
  { id: "ortho_systolic_drop", value: 20, rule: "gte", unit: "mmHg", min: 5, max: 60, step: 1, source: "Freeman et al., 2011 · CDC STEADI" },
  { id: "ortho_diastolic_drop", value: 10, rule: "gte", unit: "mmHg", min: 5, max: 40, step: 1, source: "Freeman et al., 2011 · CDC STEADI" },
  { id: "polypharmacy_min", value: 5, rule: "gte", unit: "med.", min: 2, max: 15, step: 1, source: "Masnoon et al., 2017" },
  { id: "gds15_min", value: 5, rule: "gte", unit: "/15", min: 1, max: 15, step: 1, source: "OMS ICOPE, avaliação detalhada" },
];

export type SeniorReferenceOverrides = Partial<Record<SeniorReferenceId, { value?: number; source?: string }>>;

/** Padrões + ajustes salvos. Valor fora da faixa ou inválido volta ao padrão. */
export function resolveReferences(overrides?: SeniorReferenceOverrides | null): SeniorReference[] {
  return SENIOR_REFERENCE_DEFAULTS.map((ref) => {
    const o = overrides?.[ref.id];
    const v = Number(o?.value);
    const value = o?.value != null && Number.isFinite(v) && v >= ref.min && v <= ref.max ? v : ref.value;
    const source = typeof o?.source === "string" && o.source.trim() ? o.source.trim().slice(0, 160) : ref.source;
    return { ...ref, value, source };
  });
}

export const referenceValue = (refs: SeniorReference[], id: SeniorReferenceId): number =>
  refs.find((r) => r.id === id)?.value ?? SENIOR_REFERENCE_DEFAULTS.find((r) => r.id === id)!.value;

/** Guarda só o que difere do padrão, para que uma revisão futura dos padrões alcance quem não editou. */
export function diffFromDefaults(refs: SeniorReference[]): SeniorReferenceOverrides {
  const out: SeniorReferenceOverrides = {};
  for (const ref of refs) {
    const def = SENIOR_REFERENCE_DEFAULTS.find((d) => d.id === ref.id);
    if (!def) continue;
    const entry: { value?: number; source?: string } = {};
    if (ref.value !== def.value) entry.value = ref.value;
    if (ref.source.trim() && ref.source.trim() !== def.source) entry.source = ref.source.trim();
    if (Object.keys(entry).length) out[ref.id] = entry;
  }
  return out;
}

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
  const items = [a.sarcfStrength, a.sarcfAssist, a.sarcfRise, a.sarcfClimb];
  const complete = items.every(Boolean) && !!a.falls12m;
  const total = complete
    ? items.reduce((sum, level) => sum + SARCF_POINTS[level as SarcfLevel], 0) + FALLS_POINTS[a.falls12m as Falls]
    : null;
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
}

/** Bloco 60+ gravado dentro do relato da avaliação (`anamnesis_data`). */
export const readSeniorRecord = (anamnesis: any): SeniorRecord | null =>
  anamnesis && typeof anamnesis === "object" && anamnesis.senior && typeof anamnesis.senior.answers === "object"
    ? (anamnesis.senior as SeniorRecord)
    : null;

export const assessmentLinkKind = (anamnesis: any): AssessmentLinkKind =>
  anamnesis?.linkKind === "60mais" || anamnesis?.linkKind === "padrao+60mais" ? anamnesis.linkKind : "padrao";
