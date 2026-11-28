/** One knee instrument per assessment: KOOS, IKDC and VISA-P measure overlapping
 *  constructs, so stacking them only lengthens the visit. Pure rule, no AI. */
export type KneeInstrumentId = "koos" | "ikdc" | "visa_p";

export const KNEE_INSTRUMENT_IDS: KneeInstrumentId[] = ["koos", "ikdc", "visa_p"];

/** Regions that are the knee itself (thigh/shin alone keep the generic choice). */
export const KNEE_REGION_IDS = [
  "right_knee", "left_knee", "right_knee_back", "left_knee_back",
  "knee_side", "knee_left", "knee_right",
];

export type KneeReason =
  | "requested" | "continuity" | "osteoarthritis" | "patellar_tendon_text"
  | "ligament_or_instability" | "anterior_load_pain" | "default";

export interface KneeContext {
  /** Explicit professional choice; always wins. */
  requested?: KneeInstrumentId | null;
  /** Instruments answered in the previous assessment (reassessment comparability). */
  previousIds?: string[];
  twistTrauma?: boolean;
  /** Pain marked only at the front of the knee. */
  anteriorOnly?: boolean;
  swelling?: boolean;
  /** Regular sport practice or athlete. */
  active?: boolean;
  over55?: boolean;
  /** Free text: complaint, history, surgeries, aggravating factors. */
  text?: string;
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const OA_RE = /artrose|osteoartr|gonartrose|protese|artroplastia|arthroplasty|knee replacement/;
const TENDON_RE = /tend(inopatia|inite|inose|ao) patelar|patelar tend|joelho d[eo] saltador|jumper'?s knee|patellar tend/;
const LIGAMENT_RE = /\blc[apml]\b|\b[ap]cl\b|ligament|menisc|falseio|instabilidade|entorse|giving way|instability|sprain|luxacao (da |de )?patela|patellar dislocation/;

export function selectKneeInstrument(ctx: KneeContext = {}): { id: KneeInstrumentId; reason: KneeReason } {
  if (ctx.requested && KNEE_INSTRUMENT_IDS.includes(ctx.requested)) return { id: ctx.requested, reason: "requested" };
  const previous = KNEE_INSTRUMENT_IDS.find((id) => ctx.previousIds?.includes(id));
  if (previous) return { id: previous, reason: "continuity" };
  const text = norm(ctx.text || "");
  if (OA_RE.test(text)) return { id: "koos", reason: "osteoarthritis" };
  if (TENDON_RE.test(text)) return { id: "visa_p", reason: "patellar_tendon_text" };
  if (ctx.twistTrauma || LIGAMENT_RE.test(text)) return { id: "ikdc", reason: "ligament_or_instability" };
  if (ctx.anteriorOnly && ctx.active && !ctx.swelling && !ctx.over55) return { id: "visa_p", reason: "anterior_load_pain" };
  return { id: "koos", reason: "default" };
}

/** Context from the guided anamnesis (patient/professional/clinic links). */
export function kneeContextFromAnamnesis(a: any, previousIds?: string[]): KneeContext {
  if (!a) return { previousIds };
  const sub: string[] = Array.isArray(a.painSubArea) ? a.painSubArea : [];
  return {
    previousIds,
    twistTrauma: a.hadTwist === "anamnesis.trauma.yes",
    anteriorOnly: sub.length === 1 && sub[0] === "front",
    swelling: a.hasLocalSwelling === "anamnesis.trauma.yes",
    active: a.activityLevel === "anamnesis.activity.regular" || a.activityLevel === "anamnesis.activity.athlete",
    over55: a.ageRange === "anamnesis.age.over_55",
    text: [a.customComplaint, a.surgeryDetails, a.aggravatingFactors].filter(Boolean).join(" "),
  };
}

export function kneeReasonLabel(reason: KneeReason, lang: string): string {
  const pt: Record<KneeReason, string> = {
    requested: "Escolha do profissional.",
    continuity: "Mesmo instrumento da avaliação anterior, para comparar a evolução.",
    osteoarthritis: "Relato de artrose ou prótese: o KOOS cobre dor, rigidez e vida diária.",
    patellar_tendon_text: "Relato de tendão patelar: o VISA-P mede dor e tolerância à carga do tendão.",
    ligament_or_instability: "Torção, lesão de ligamento/menisco ou instabilidade: o IKDC mede sintomas, falseio e esporte.",
    anterior_load_pain: "Dor só na frente do joelho, sem torção nem inchaço, em pessoa ativa: perfil de sobrecarga do tendão patelar.",
    default: "Sem sinal de lesão ligamentar ou de tendão patelar: o KOOS é o instrumento geral do joelho.",
  };
  const en: Record<KneeReason, string> = {
    requested: "Professional's choice.",
    continuity: "Same instrument as the previous assessment, to compare progress.",
    osteoarthritis: "Osteoarthritis or joint replacement reported: KOOS covers pain, stiffness and daily living.",
    patellar_tendon_text: "Patellar tendon reported: VISA-P measures tendon pain and load tolerance.",
    ligament_or_instability: "Twist, ligament/meniscus injury or instability: IKDC measures symptoms, giving way and sport.",
    anterior_load_pain: "Pain only at the front of the knee, no twist or swelling, in an active person: patellar tendon overload profile.",
    default: "No sign of ligament injury or patellar tendon overload: KOOS is the general knee instrument.",
  };
  const es: Record<KneeReason, string> = {
    requested: "Elección del profesional.",
    continuity: "Mismo instrumento de la evaluación anterior, para comparar la evolución.",
    osteoarthritis: "Relato de artrosis o prótesis: el KOOS cubre dolor, rigidez y vida diaria.",
    patellar_tendon_text: "Relato de tendón rotuliano: el VISA-P mide dolor y tolerancia a la carga del tendón.",
    ligament_or_instability: "Torsión, lesión de ligamento/menisco o inestabilidad: el IKDC mide síntomas, fallo y deporte.",
    anterior_load_pain: "Dolor solo en la parte anterior de la rodilla, sin torsión ni hinchazón, en persona activa: perfil de sobrecarga del tendón rotuliano.",
    default: "Sin señal de lesión ligamentaria o del tendón rotuliano: el KOOS es el instrumento general de la rodilla.",
  };
  return (lang === "pt" ? pt : lang === "es" ? es : en)[reason];
}
