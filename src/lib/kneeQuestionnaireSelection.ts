/** One knee instrument per assessment: KOOS, IKDC, VISA-P and Kujala measure
 *  overlapping constructs, so stacking them only lengthens the visit. Pure rule, no AI. */
export type KneeInstrumentId = "koos" | "ikdc" | "visa_p" | "kujala";

export const KNEE_INSTRUMENT_IDS: KneeInstrumentId[] = ["koos", "ikdc", "visa_p", "kujala"];

/** Regions that are the knee itself (thigh/shin alone keep the generic choice). */
export const KNEE_REGION_IDS = [
  "right_knee", "left_knee", "right_knee_back", "left_knee_back",
  "knee_side", "knee_left", "knee_right",
];

export type KneeReason =
  | "requested" | "continuity" | "osteoarthritis" | "patellar_tendon_text"
  | "ligament_or_instability" | "patellofemoral_text" | "anterior_load_pain"
  | "anterior_knee_pain" | "default";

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
  /** Competitive athlete: anterior pain here suggests tendon overload (VISA-P). */
  athlete?: boolean;
  over55?: boolean;
  /** Free text: complaint, history, surgeries, aggravating factors. */
  text?: string;
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const OA_RE = /artrose|osteoartr|gonartrose|protese|artroplastia|arthroplasty|knee replacement/;
const TENDON_RE = /tend(inopatia|inite|inose|ao) patelar|ligamento patelar|patelar tend|joelho d[eo] saltador|jumper'?s knee|patellar tend/;
/** Named ligament/meniscus structures: stronger than a patellofemoral mention. */
const STRUCTURE_RE = /\blc[apml]\b|\b[ap]cl\b|ligament|menisc/;
const PATELLOFEMORAL_RE = /femoro-?patelar|patelo-?femoral|femororrotulian|patellofemoral|condromalacia|chondromalacia|condropatia patelar|dor anterior (no|do|de) joelho|anterior knee pain|joelho d[eo] corredor|runner'?s knee|sinal do cinema|(sub)?luxacao (da |de )?(patela|rotula)|instabilidade (da |de )?(patela|patelar|rotula)|patellar (dislocation|subluxation|instability)/;
const INSTABILITY_RE = /falseio|instabilidade|entorse|giving way|instability|sprain/;

export function selectKneeInstrument(ctx: KneeContext = {}): { id: KneeInstrumentId; reason: KneeReason } {
  if (ctx.requested && KNEE_INSTRUMENT_IDS.includes(ctx.requested)) return { id: ctx.requested, reason: "requested" };
  const previous = KNEE_INSTRUMENT_IDS.find((id) => ctx.previousIds?.includes(id));
  if (previous) return { id: previous, reason: "continuity" };
  const text = norm(ctx.text || "");
  if (OA_RE.test(text)) return { id: "koos", reason: "osteoarthritis" };
  if (TENDON_RE.test(text)) return { id: "visa_p", reason: "patellar_tendon_text" };
  if (STRUCTURE_RE.test(text)) return { id: "ikdc", reason: "ligament_or_instability" };
  if (PATELLOFEMORAL_RE.test(text)) return { id: "kujala", reason: "patellofemoral_text" };
  if (ctx.twistTrauma || INSTABILITY_RE.test(text)) return { id: "ikdc", reason: "ligament_or_instability" };
  if (ctx.anteriorOnly && !ctx.over55) {
    // Jumping-athlete profile points to the tendon; every other anterior pain is patellofemoral.
    if (ctx.athlete && !ctx.swelling) return { id: "visa_p", reason: "anterior_load_pain" };
    return { id: "kujala", reason: "anterior_knee_pain" };
  }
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
    athlete: a.activityLevel === "anamnesis.activity.athlete",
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
    patellofemoral_text: "Relato de dor femoropatelar ou instabilidade da patela: o Kujala mede escadas, agachamento, sentar prolongado e falseio da patela.",
    anterior_load_pain: "Dor só na frente do joelho, sem torção nem inchaço, em atleta: perfil de sobrecarga do tendão patelar.",
    anterior_knee_pain: "Dor só na frente do joelho, sem torção: perfil de dor femoropatelar, medido pelo Kujala.",
    default: "Sem sinal de lesão ligamentar, de tendão patelar ou de dor femoropatelar: o KOOS é o instrumento geral do joelho.",
  };
  const en: Record<KneeReason, string> = {
    requested: "Professional's choice.",
    continuity: "Same instrument as the previous assessment, to compare progress.",
    osteoarthritis: "Osteoarthritis or joint replacement reported: KOOS covers pain, stiffness and daily living.",
    patellar_tendon_text: "Patellar tendon reported: VISA-P measures tendon pain and load tolerance.",
    ligament_or_instability: "Twist, ligament/meniscus injury or instability: IKDC measures symptoms, giving way and sport.",
    patellofemoral_text: "Patellofemoral pain or patellar instability reported: Kujala measures stairs, squatting, prolonged sitting and patellar giving way.",
    anterior_load_pain: "Pain only at the front of the knee, no twist or swelling, in an athlete: patellar tendon overload profile.",
    anterior_knee_pain: "Pain only at the front of the knee, no twist: patellofemoral pain profile, measured by Kujala.",
    default: "No sign of ligament injury, patellar tendon overload or patellofemoral pain: KOOS is the general knee instrument.",
  };
  const es: Record<KneeReason, string> = {
    requested: "Elección del profesional.",
    continuity: "Mismo instrumento de la evaluación anterior, para comparar la evolución.",
    osteoarthritis: "Relato de artrosis o prótesis: el KOOS cubre dolor, rigidez y vida diaria.",
    patellar_tendon_text: "Relato de tendón rotuliano: el VISA-P mide dolor y tolerancia a la carga del tendón.",
    ligament_or_instability: "Torsión, lesión de ligamento/menisco o inestabilidad: el IKDC mide síntomas, fallo y deporte.",
    patellofemoral_text: "Relato de dolor femororrotuliano o inestabilidad de la rótula: el Kujala mide escaleras, sentadilla, estar sentado mucho tiempo y fallo de la rótula.",
    anterior_load_pain: "Dolor solo en la parte anterior de la rodilla, sin torsión ni hinchazón, en deportista: perfil de sobrecarga del tendón rotuliano.",
    anterior_knee_pain: "Dolor solo en la parte anterior de la rodilla, sin torsión: perfil de dolor femororrotuliano, medido por el Kujala.",
    default: "Sin señal de lesión ligamentaria, del tendón rotuliano o de dolor femororrotuliano: el KOOS es el instrumento general de la rodilla.",
  };
  return (lang === "pt" ? pt : lang === "es" ? es : en)[reason];
}
