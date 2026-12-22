/**
 * Módulo 60+ — textos do estado geral, dos instrumentos (Katz, Lawton, MEEM) e
 * do ambiente por cômodo. O MEEM traz só o nome dos domínios e a pontuação
 * máxima: as perguntas do instrumento nunca entram no app.
 */
import type { GeneralChoiceId, GeneralState, MeemDomainId, RoomId } from "@/lib/seniorInstruments";
import { GENERAL_CHOICES, GENERAL_FLAGS } from "@/lib/seniorInstruments";
import type { SeniorLang } from "@/constants/seniorModuleTexts";

type Tri = Record<SeniorLang, string>;
type Sex = "female" | "male" | undefined;
/** Texto com concordância: feminino, masculino e neutro (sexo não informado). */
type Gendered = { f: Tri; m: Tri; n: Tri };
const same = (t: Tri): Gendered => ({ f: t, m: t, n: t });
const pick = (g: Gendered, sex: Sex, lang: SeniorLang): string => (sex === "female" ? g.f : sex === "male" ? g.m : g.n)[lang];

export const EXTRA = {
  rr: { pt: "FR (irpm)", en: "RR (breaths/min)", es: "FR (rpm)" },
  bpWithin: { pt: "PA dentro da faixa de referência no momento da aferição", en: "BP within the reference range at the time of measurement", es: "PA dentro del rango de referencia en el momento de la medición" },
  bpOutside: { pt: "PA de {v} mmHg no momento da aferição", en: "BP of {v} mmHg at the time of measurement", es: "PA de {v} mmHg en el momento de la medición" },
  general: { pt: "Estado geral", en: "General state", es: "Estado general" },
  generalHint: { pt: "Toque no que observar. Só o que for marcado entra no relatório.", en: "Tap what you observe. Only what is marked goes into the report.", es: "Toque lo que observe. Solo lo marcado entra en el informe." },
  generalPreview: { pt: "No relatório:", en: "In the report:", es: "En el informe:" },
  about: { pt: "O que significa", en: "What it means", es: "Qué significa" },
  auscultation: { pt: "Ausculta pulmonar", en: "Lung auscultation", es: "Auscultación pulmonar" },
  auscultationPlaceholder: { pt: "Opcional", en: "Optional", es: "Opcional" },
  rooms: { pt: "Descrever por cômodo", en: "Describe by room", es: "Describir por ambiente" },
  roomsHint: { pt: "Texto curto e opcional. Só os cômodos descritos entram no relatório.", en: "Short, optional text. Only the rooms described go into the report.", es: "Texto corto y opcional. Solo los ambientes descritos entran en el informe." },
  roomsTitle: { pt: "Avaliação ambiental", en: "Home assessment", es: "Evaluación ambiental" },
  roomsTitlePatient: { pt: "Ambiente da casa", en: "Home environment", es: "Ambiente de la casa" },
  examTitle: { pt: "Sinais vitais, estado geral e instrumentos", en: "Vital signs, general state and instruments", es: "Signos vitales, estado general e instrumentos" },
  restVitals: { pt: "Sinais vitais em repouso", en: "Resting vital signs", es: "Signos vitales en reposo" },
  instruments: { pt: "Instrumentos de autonomia e cognição", en: "Autonomy and cognition instruments", es: "Instrumentos de autonomía y cognición" },
  katz: { pt: "Índice de Katz (atividades básicas)", en: "Katz index (basic activities)", es: "Índice de Katz (actividades básicas)" },
  katzShort: { pt: "Katz (AVD básicas)", en: "Katz (basic ADL)", es: "Katz (AVD básicas)" },
  lawton: { pt: "Escala de Lawton (atividades instrumentais)", en: "Lawton scale (instrumental activities)", es: "Escala de Lawton (actividades instrumentales)" },
  lawtonShort: { pt: "Lawton (AIVD)", en: "Lawton (IADL)", es: "Lawton (AIVD)" },
  partial: { pt: "{a} de {n} itens respondidos; a soma aparece com todos.", en: "{a} of {n} items answered; the total shows with all of them.", es: "{a} de {n} ítems respondidos; la suma aparece con todos." },
  total: { pt: "{v} de {m} pontos", en: "{v} of {m} points", es: "{v} de {m} puntos" },
  clear: { pt: "Limpar", en: "Clear", es: "Borrar" },
  meem: { pt: "MEEM por domínio", en: "MMSE by domain", es: "MMSE por dominio" },
  meemHint: {
    pt: "Aplique com a sua folha e anote aqui só os pontos de cada domínio. As perguntas do MEEM não entram no app.",
    en: "Apply it with your own form and record only the points of each domain here. The MMSE questions are not in the app.",
    es: "Aplíquelo con su hoja y anote aquí solo los puntos de cada dominio. Las preguntas del MMSE no entran en la app.",
  },
  meemTotal: { pt: "MEEM: {v} de 30", en: "MMSE: {v} of 30", es: "MMSE: {v} de 30" },
  meemShort: { pt: "MEEM", en: "MMSE", es: "MMSE" },
  meemCut: { pt: "referência pela escolaridade: {r} ou mais", en: "schooling reference: {r} or more", es: "referencia por escolaridad: {r} o más" },
  meemNoSchooling: { pt: "Informe os anos de escolaridade para ler o resultado.", en: "Enter the years of schooling to read the result.", es: "Informe los años de escolaridad para leer el resultado." },
  meemBelow: { pt: "abaixo da referência pela escolaridade", en: "below the schooling reference", es: "por debajo de la referencia por escolaridad" },
  meemWithin: { pt: "dentro da referência pela escolaridade", en: "within the schooling reference", es: "dentro de la referencia por escolaridad" },
  schoolingFromRecord: { pt: "Escolaridade do cadastro: {v} anos", en: "Schooling from the record: {v} years", es: "Escolaridad del registro: {v} años" },
} satisfies Record<string, Tri>;

const FLAG_LABELS: Record<(typeof GENERAL_FLAGS)[number], Gendered> = {
  lucid: {
    f: { pt: "Lúcida e orientada", en: "Alert and oriented", es: "Lúcida y orientada" },
    m: { pt: "Lúcido e orientado", en: "Alert and oriented", es: "Lúcido y orientado" },
    n: { pt: "Lúcido(a) e orientado(a)", en: "Alert and oriented", es: "Lúcido(a) y orientado(a)" },
  },
  verbal: same({ pt: "Boa comunicação verbal", en: "Good verbal communication", es: "Buena comunicación verbal" }),
  acyanotic: {
    f: { pt: "Acianótica", en: "Acyanotic", es: "Acianótica" },
    m: { pt: "Acianótico", en: "Acyanotic", es: "Acianótico" },
    n: { pt: "Acianótico(a)", en: "Acyanotic", es: "Acianótico(a)" },
  },
  anicteric: {
    f: { pt: "Anictérica", en: "Anicteric", es: "Anictérica" },
    m: { pt: "Anictérico", en: "Anicteric", es: "Anictérico" },
    n: { pt: "Anictérico(a)", en: "Anicteric", es: "Anictérico(a)" },
  },
};

const CHOICE_LABELS: Record<GeneralChoiceId, Record<string, Gendered>> = {
  ventilation: {
    room_air: same({ pt: "Ventilando em ar ambiente", en: "Breathing room air", es: "Ventilando en aire ambiente" }),
    o2: same({ pt: "Em O2 suplementar", en: "On supplemental oxygen", es: "Con O2 suplementario" }),
  },
  breathing: {
    eupneic: {
      f: { pt: "Eupneica", en: "Eupneic", es: "Eupneica" },
      m: { pt: "Eupneico", en: "Eupneic", es: "Eupneico" },
      n: { pt: "Eupneico(a)", en: "Eupneic", es: "Eupneico(a)" },
    },
    dyspneic: {
      f: { pt: "Dispneica", en: "Dyspneic", es: "Disneica" },
      m: { pt: "Dispneico", en: "Dyspneic", es: "Disneico" },
      n: { pt: "Dispneico(a)", en: "Dyspneic", es: "Disneico(a)" },
    },
  },
  color: {
    normal: {
      f: { pt: "Normocorada", en: "Normal skin colour", es: "Normocoloreada" },
      m: { pt: "Normocorado", en: "Normal skin colour", es: "Normocoloreado" },
      n: { pt: "Normocorado(a)", en: "Normal skin colour", es: "Normocoloreado(a)" },
    },
    pale: {
      f: { pt: "Hipocorada", en: "Pale", es: "Hipocoloreada" },
      m: { pt: "Hipocorado", en: "Pale", es: "Hipocoloreado" },
      n: { pt: "Hipocorado(a)", en: "Pale", es: "Hipocoloreado(a)" },
    },
  },
  cough: {
    no: same({ pt: "Sem tosse", en: "No cough", es: "Sin tos" }),
    yes: same({ pt: "Com tosse", en: "With cough", es: "Con tos" }),
  },
  secretion: {
    no: same({ pt: "Sem secreção", en: "No secretion", es: "Sin secreción" }),
    yes: same({ pt: "Com secreção", en: "With secretion", es: "Con secreción" }),
  },
};

/** Uma linha por termo, para quem não é da área hospitalar. */
export const GENERAL_INFO: Record<(typeof GENERAL_FLAGS)[number] | GeneralChoiceId, Tri> = {
  lucid: { pt: "Acordado, atento e sabendo quem é, onde está e em que época.", en: "Awake, attentive and aware of who they are, where they are and the date.", es: "Despierto, atento y sabiendo quién es, dónde está y en qué época." },
  verbal: { pt: "Entende o que é dito e responde com fala clara.", en: "Understands what is said and answers with clear speech.", es: "Entiende lo que se dice y responde con habla clara." },
  acyanotic: { pt: "Sem cor azulada em lábios e pontas dos dedos, sinal de boa oxigenação.", en: "No bluish colour on lips and fingertips, a sign of good oxygenation.", es: "Sin color azulado en labios y puntas de los dedos, señal de buena oxigenación." },
  anicteric: { pt: "Sem cor amarelada na pele e nos olhos.", en: "No yellowish colour of skin and eyes.", es: "Sin color amarillento en la piel y los ojos." },
  ventilation: { pt: "Respira o ar do ambiente ou recebe oxigênio por cateter ou máscara.", en: "Breathes room air or receives oxygen by cannula or mask.", es: "Respira el aire del ambiente o recibe oxígeno por cánula o mascarilla." },
  breathing: { pt: "Eupneico: respira sem esforço. Dispneico: falta de ar ou esforço para respirar.", en: "Eupneic: breathes without effort. Dyspneic: shortness of breath or laboured breathing.", es: "Eupneico: respira sin esfuerzo. Disneico: falta de aire o esfuerzo para respirar." },
  color: { pt: "Normocorado: pele e mucosas com cor habitual. Hipocorado: palidez.", en: "Normal colour: skin and mucosa with usual colour. Pale: pallor.", es: "Normocoloreado: piel y mucosas con color habitual. Hipocoloreado: palidez." },
  cough: { pt: "Presença de tosse durante a consulta ou no relato.", en: "Cough during the visit or as reported.", es: "Presencia de tos durante la consulta o en el relato." },
  secretion: { pt: "Catarro percebido na tosse ou na respiração.", en: "Phlegm noticed on coughing or breathing.", es: "Flema percibida en la tos o la respiración." },
};

export const generalFlagLabel = (flag: (typeof GENERAL_FLAGS)[number], sex: Sex, lang: SeniorLang) => pick(FLAG_LABELS[flag], sex, lang);
export const generalChoiceLabel = (key: GeneralChoiceId, value: string, sex: Sex, lang: SeniorLang) => pick(CHOICE_LABELS[key][value], sex, lang);

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Frase de estado geral do relatório, só com o que foi marcado. Vazia quando nada foi marcado. */
export function generalStateSentence(g: GeneralState | null | undefined, sex: Sex, lang: SeniorLang): string {
  if (!g) return "";
  const withWord = lang === "en" ? "with" : "con";
  const parts: string[] = [];
  for (const flag of GENERAL_FLAGS) {
    if (!g[flag]) continue;
    const label = lowerFirst(generalFlagLabel(flag, sex, lang));
    parts.push(flag === "verbal" ? `${lang === "pt" ? "com" : withWord} ${label}` : label);
  }
  // Ordem da frase clínica: respiração, ventilação, coloração, tosse, secreção.
  for (const key of ["breathing", "ventilation", "color", "cough", "secretion"] as GeneralChoiceId[]) {
    const value = g[key];
    if (value && (GENERAL_CHOICES[key] as readonly string[]).includes(value)) parts.push(lowerFirst(generalChoiceLabel(key, value, sex, lang)).replace(/^o2/, "O2"));
  }
  if (!parts.length) return "";
  const and = lang === "pt" ? " e " : lang === "es" ? " y " : " and ";
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")}${and}${parts[parts.length - 1]}` : parts[0];
  return `${lang === "en" ? "Patient" : "Paciente"} ${list}.`;
}

export const ROOM_LABELS: Record<RoomId, Tri> = {
  bedroom: { pt: "Quarto", en: "Bedroom", es: "Dormitorio" },
  bathroom: { pt: "Banheiro", en: "Bathroom", es: "Baño" },
  living: { pt: "Sala e cozinha", en: "Living room and kitchen", es: "Sala y cocina" },
  stairs: { pt: "Escadas e áreas externas", en: "Stairs and outdoor areas", es: "Escaleras y áreas externas" },
  other: { pt: "Outros", en: "Other", es: "Otros" },
};

export const KATZ_ITEM_LABELS: Record<string, Tri> = {
  bath: { pt: "Banho", en: "Bathing", es: "Baño" },
  dress: { pt: "Vestir-se", en: "Dressing", es: "Vestirse" },
  toilet: { pt: "Uso do vaso sanitário", en: "Toileting", es: "Uso del inodoro" },
  transfer: { pt: "Transferência (cama e cadeira)", en: "Transferring (bed and chair)", es: "Transferencia (cama y silla)" },
  continence: { pt: "Continência", en: "Continence", es: "Continencia" },
  feed: { pt: "Alimentação", en: "Feeding", es: "Alimentación" },
};
export const LAWTON_ITEM_LABELS: Record<string, Tri> = {
  phone: { pt: "Usar o telefone", en: "Using the telephone", es: "Usar el teléfono" },
  transport: { pt: "Ir a locais distantes (transporte)", en: "Going to distant places (transport)", es: "Ir a lugares distantes (transporte)" },
  shopping: { pt: "Fazer compras", en: "Shopping", es: "Hacer compras" },
  meals: { pt: "Preparar refeições", en: "Preparing meals", es: "Preparar comidas" },
  housework: { pt: "Trabalho doméstico", en: "Housework", es: "Trabajo doméstico" },
  meds: { pt: "Tomar os remédios", en: "Taking medicines", es: "Tomar los medicamentos" },
  money: { pt: "Cuidar do dinheiro", en: "Handling money", es: "Manejar el dinero" },
};
export const LEVEL_LABELS: Record<string, Tri> = {
  independent: { pt: "Independente", en: "Independent", es: "Independiente" },
  partial: { pt: "Com ajuda", en: "With help", es: "Con ayuda" },
  dependent: { pt: "Dependente", en: "Dependent", es: "Dependiente" },
};
export const BAND_LABELS: Record<"katz" | "lawton", Record<string, Tri>> = {
  katz: {
    independent: { pt: "independente nas atividades básicas", en: "independent in basic activities", es: "independiente en las actividades básicas" },
    moderate: { pt: "dependência parcial nas atividades básicas", en: "partial dependence in basic activities", es: "dependencia parcial en las actividades básicas" },
    severe: { pt: "dependência importante nas atividades básicas", en: "major dependence in basic activities", es: "dependencia importante en las actividades básicas" },
  },
  lawton: {
    independent: { pt: "independente nas atividades instrumentais", en: "independent in instrumental activities", es: "independiente en las actividades instrumentales" },
    partial: { pt: "dependência parcial nas atividades instrumentais", en: "partial dependence in instrumental activities", es: "dependencia parcial en las actividades instrumentales" },
    dependent: { pt: "dependente nas atividades instrumentais", en: "dependent in instrumental activities", es: "dependiente en las actividades instrumentales" },
  },
};

export const MEEM_DOMAIN_LABELS: Record<MeemDomainId, Tri> = {
  timeOrientation: { pt: "Orientação temporal", en: "Orientation to time", es: "Orientación temporal" },
  placeOrientation: { pt: "Orientação espacial", en: "Orientation to place", es: "Orientación espacial" },
  registration: { pt: "Memória imediata", en: "Registration", es: "Memoria inmediata" },
  attention: { pt: "Atenção e cálculo", en: "Attention and calculation", es: "Atención y cálculo" },
  recall: { pt: "Evocação", en: "Recall", es: "Evocación" },
  language: { pt: "Linguagem", en: "Language", es: "Lenguaje" },
  praxis: { pt: "Praxia construtiva", en: "Constructional praxis", es: "Praxia constructiva" },
};
